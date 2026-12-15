import {createAnalytics, createNoopAnalyticsAdapter} from '@eciperay/client';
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

  test('exactly one route in the tree renders the recipe page', () => {
    const rendering = flattenRoutes(routes).filter(
      route =>
        isValidElement(route.element) &&
        route.element.type === RecipeDetailPage,
    );

    expect(rendering.map(route => route.path)).toEqual(['/recipe/:id/:slug?']);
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
});
