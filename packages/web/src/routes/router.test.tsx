import {
  createAnalytics,
  createNoopAnalyticsAdapter,
  queryKeys,
} from '@eciperay/client';
import {isValidElement} from 'react';
import {renderToString} from 'react-dom/server';
import type {RouteObject, StaticHandlerContext} from 'react-router-dom';

import {AppProviders} from '../components/AppProviders.js';
import {createI18n} from '../i18n/i18n.js';
import {supabase} from '../lib/supabase.js';
import {RecipeDetailPage} from '../pages/RecipeDetailPage.js';
import {makeQueryClient} from '../test/testUtils.js';

import {
  createAppStaticRouter,
  router,
  routes,
  StaticAppRouter,
  staticHandler,
} from './router.js';

const queryContext = async (path: string): Promise<StaticHandlerContext> => {
  const context = await staticHandler.query(
    new Request(`http://localhost${path}`),
  );
  if (context instanceof Response) {
    throw new Error(`expected a handler context for ${path}`);
  }
  return context;
};

const flattenRoutes = (tree: RouteObject[]): RouteObject[] =>
  tree.flatMap(route => [route, ...flattenRoutes(route.children ?? [])]);

describe('unified route tree (#984)', () => {
  test('the static handler matches a public route from the shared tree', async () => {
    const context = await queryContext('/privacy');

    expect(context.statusCode).toBe(200);
    expect(context.matches.at(-1)?.route.path).toBe('/privacy');
  });

  test('the static handler reports 404 for an unknown path', async () => {
    const context = await queryContext('/no-such-route');

    expect(context.statusCode).toBe(404);
  });

  test('createAppStaticRouter builds an initialized router for the match', async () => {
    const context = await queryContext('/privacy');

    const appRouter = createAppStaticRouter(context);

    expect(appRouter.state.initialized).toBe(true);
    expect(appRouter.state.location.pathname).toBe('/privacy');
  });

  test('StaticAppRouter renders the matched page inside the provider stack', async () => {
    const context = await queryContext('/privacy');

    const html = renderToString(
      <AppProviders
        analytics={createAnalytics(createNoopAnalyticsAdapter(), 'web')}
        i18n={createI18n('en-US')}
        queryClient={makeQueryClient()}
        supabase={supabase}
      >
        <StaticAppRouter context={context} />
      </AppProviders>,
    );

    expect(html).toContain('Privacy Policy');
  });

  test('the router export is a browser router in a browser environment', () => {
    expect('state' in router).toBe(true);
    expect('navigate' in router).toBe(true);
  });

  test('exactly one route in the tree renders the recipe page', async () => {
    // Since #1325 the recipe page loads through route-level lazy(),
    // so the rendering route is the one whose lazy() resolves to
    // RecipeDetailPage — there must be exactly one such route.
    const candidates = flattenRoutes(routes).filter(
      route => route.lazy !== undefined || route.element !== undefined,
    );
    const rendering: string[] = [];
    for (const route of candidates) {
      if (
        isValidElement(route.element) &&
        route.element.type === RecipeDetailPage
      ) {
        rendering.push(route.path ?? '');
      } else if (typeof route.lazy === 'function') {
        const resolved = await route.lazy();
        if (resolved.Component === RecipeDetailPage) {
          rendering.push(route.path ?? '');
        }
      }
    }

    expect(rendering).toEqual(['/recipe/:id/:slug?']);
  });

  test('the app recipe path answers with a redirect to the one recipe route', async () => {
    const context = await staticHandler.query(
      new Request('http://localhost/recipes/abc-123/some-slug?x=1'),
    );

    expect(context).toBeInstanceOf(Response);
    if (context instanceof Response) {
      expect(context.status).toBe(302);
      expect(context.headers.get('Location')).toBe(
        '/recipe/abc-123/some-slug?x=1',
      );
    }
  });

  // The bare-ID regression (Copilot review, PR #1221): the loader on
  // the production route tree resolves the slug from the ID, so
  // /recipe/:id answers with a redirect to the canonical slugged
  // URL instead of the page's not-found state.
  test('the bare-ID recipe URL redirects to the canonical slugged URL', async () => {
    const result = await staticHandler.query(
      new Request('http://localhost/recipe/recipe-uuid-1'),
      {
        requestContext: {
          apiBaseUrl: 'http://localhost:8080/api',
          queryClient: makeQueryClient(),
          session: null,
        },
      },
    );

    expect(result).toBeInstanceOf(Response);
    if (result instanceof Response) {
      expect(result.status).toBe(302);
      expect(result.headers.get('Location')).toBe(
        '/recipe/recipe-uuid-1/test-recipe',
      );
    }
  });

  test('the slugged recipe URL matches with the loader data in the cache', async () => {
    const queryClient = makeQueryClient();
    const context = await staticHandler.query(
      new Request('http://localhost/recipe/recipe-uuid-1/test-recipe'),
      {
        requestContext: {
          apiBaseUrl: 'http://localhost:8080/api',
          queryClient,
          session: null,
        },
      },
    );

    if (context instanceof Response) {
      throw new Error('expected a handler context for the slugged URL');
    }
    expect(context.statusCode).toBe(200);
    expect(
      queryClient.getQueryData([
        ...queryKeys.publicRecipe('recipe-uuid-1', 'test-recipe', undefined),
        'anonymous',
      ]),
    ).toMatchObject({canonicalSlug: 'test-recipe'});
  });
});
