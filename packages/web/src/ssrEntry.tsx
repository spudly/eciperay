import {
  createAnalytics,
  createNoopAnalyticsAdapter,
  createSupabaseClient,
} from '@eciperay/client';
import {QueryClient} from '@tanstack/react-query';
import {
  renderToPipeableStream,
  type PipeableStream,
  type RenderToPipeableStreamOptions,
} from 'react-dom/server';

import {AppProviders} from './components/AppProviders.js';
import {createI18n} from './i18n/i18n.js';
import {SUPABASE_ANON_KEY, SUPABASE_URL} from './lib/env.js';
import {StaticRouterProvider} from 'react-router-dom';

import {
  createAppStaticRouter,
  staticHandler,
} from './routes/router.js';

export type AppSsrQueryResult = {
  redirectLocation?: string;
  statusCode: number;
};

export type AppSsrRenderer = {
  query: (url: string) => Promise<AppSsrQueryResult>;
  render: (
    url: string,
    options: RenderToPipeableStreamOptions,
  ) => Promise<PipeableStream>;
};

// The server entry for the one route tree (#984 fix round): the
// Express server renders every page through this renderer's static
// handler instead of per-route renderers. It is bundled for
// production by packages/server/scripts/buildSsrBundle.ts. The
// Supabase client here is a server instance (no browser storage):
// the browser singleton in lib/supabase.ts reads localStorage at
// module load, which the server does not have.
const serverSupabase = createSupabaseClient({
  url: SUPABASE_URL,
  anonKey: SUPABASE_ANON_KEY,
  persistSession: false,
});
const queryAppRoute = async (url: string) => {
  const context = await staticHandler.query(new Request(url));
  if (context instanceof Response) {
    return {context, response: context};
  }
  return {context, response: undefined};
};

export const appSsrRenderer: AppSsrRenderer = {
  query: async url => {
    const {context, response} = await queryAppRoute(url);
    if (response) {
      return {
        redirectLocation: response.headers.get('Location') ?? undefined,
        statusCode: response.status,
      };
    }
    return {statusCode: context.statusCode};
  },
  render: async (url, options) => {
    // Components read window.location while rendering (page-head
    // canonical URLs); on the server, point the location shim at
    // this request so those reads resolve against its origin.
    (globalThis as {location: Location}).location = new URL(
      url,
    ) as unknown as Location;
    const {context, response} = await queryAppRoute(url);
    if (response) {
      throw new Error(
        `SSR render called for a redirecting request: ${response.status}`,
      );
    }
    const queryClient = new QueryClient({
      defaultOptions: {queries: {staleTime: 30_000, retry: 1}},
    });
    return renderToPipeableStream(
      <AppProviders
        analytics={createAnalytics(createNoopAnalyticsAdapter(), 'web')}
        i18n={createI18n('en-US')}
        queryClient={queryClient}
        supabase={serverSupabase}
      >
        <StaticRouterProvider
          router={createAppStaticRouter(context)}
          context={context}
        />
      </AppProviders>,
      options,
    );
  },
};
