import {createAnalytics, createNoopAnalyticsAdapter} from '@eciperay/client';
import {renderToString} from 'react-dom/server';
import type {StaticHandlerContext} from 'react-router-dom';

import {AppProviders} from '../components/AppProviders.js';
import {createI18n} from '../i18n/i18n.js';
import {supabase} from '../lib/supabase.js';
import {makeQueryClient} from '../test/testUtils.js';

import {
  createAppStaticRouter,
  StaticAppRouter,
  staticHandler,
} from './staticRouter.js';

const queryContext = async (path: string): Promise<StaticHandlerContext> => {
  const context = await staticHandler.query(
    new Request(`http://localhost${path}`),
  );
  if (context instanceof Response) {
    throw new Error(`expected a handler context for ${path}`);
  }
  return context;
};

describe('static route tree (#984 T1)', () => {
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

    const router = createAppStaticRouter(context);

    expect(router.state.initialized).toBe(true);
    expect(router.state.location.pathname).toBe('/privacy');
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
});
