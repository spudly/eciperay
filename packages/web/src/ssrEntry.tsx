import {
  createAnalytics,
  createNoopAnalyticsAdapter,
  createSupabaseClient,
} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';
import {dehydrate, QueryClient} from '@tanstack/react-query';
import {
  renderToPipeableStream,
  type PipeableStream,
  type RenderToPipeableStreamOptions,
} from 'react-dom/server';
import {
  StaticRouterProvider,
  type StaticHandlerContext,
} from 'react-router-dom';

import {AppDocument} from './components/AppDocument.js';
import {AppProviders} from './components/AppProviders.js';
import {createI18n} from './i18n/i18n.js';
import {DocumentOriginProvider} from './lib/documentOrigin.js';
import {API_BASE_URL, SUPABASE_ANON_KEY, SUPABASE_URL} from './lib/env.js';
import type {AppSsrRequest} from './lib/ssrContract.js';
import {resolveSsrSession} from './lib/ssrSession.js';
import type {SsrState} from './lib/ssrState.js';
import {
  absoluteApiBaseUrl,
  type SsrLoaderContext,
} from './routes/recipeRouteLoader.js';
import {createAppStaticRouter, staticHandler} from './routes/router.js';

type AppSsrQueryResult = {
  redirectLocation: string | null;
  statusCode: number;
};

export type AppSsrRenderer = {
  query: (request: AppSsrRequest) => Promise<AppSsrQueryResult>;
  render: (
    request: AppSsrRequest,
    options: RenderToPipeableStreamOptions,
  ) => Promise<PipeableStream>;
};

// The server entry for the one route tree (#984): the Express
// server renders every page through this renderer's static handler
// instead of per-route renderers, as a FULL HTML document rendered
// from the React tree (AppDocument) — never a fragment spliced into
// the SPA template. It is bundled for production by
// packages/server/scripts/buildSsrBundle.ts. The Supabase client
// here is a server instance (no browser storage): the browser
// singleton in lib/supabase.ts reads localStorage at module load,
// which the server does not have.
const serverSupabase = createSupabaseClient({
  url: SUPABASE_URL,
  anonKey: SUPABASE_ANON_KEY,
  persistSession: false,
});

type PrepareResult =
  | {response: Response}
  | {
      context: StaticHandlerContext;
      queryClient: QueryClient;
      session: Session | null;
      statusCode: number;
    };

// One preparation per request: run the static handler once (route
// loaders execute here — the recipe loader prefetches its data and
// may answer with a redirect or a status override), resolving the
// request's session from its cookie first so loaders and the
// provider tree render with the viewer's identity. query() and
// render() are two calls over the same preparation (the handler
// asks, then renders), so prepare is memoized on the request
// object — loaders never run twice for one response.
const prepareRequest = async (
  request: AppSsrRequest,
): Promise<PrepareResult> => {
  const origin = new URL(request.url).origin;
  const session = await resolveSsrSession(serverSupabase, request.cookieHeader);
  const queryClient = new QueryClient({
    defaultOptions: {queries: {staleTime: 30_000, retry: 1}},
  });
  const loaderContext: SsrLoaderContext = {
    apiBaseUrl: absoluteApiBaseUrl(origin, API_BASE_URL),
    queryClient,
    session,
  };
  const context = await staticHandler.query(
    new Request(request.url, {
      headers: request.cookieHeader
        ? {cookie: request.cookieHeader}
        : undefined,
    }),
    {requestContext: loaderContext},
  );
  if (context instanceof Response) {
    return {response: context};
  }
  return {
    context,
    queryClient,
    session,
    statusCode: loaderContext.statusCodeOverride ?? context.statusCode,
  };
};

const preparations = new WeakMap<
  AppSsrRequest,
  Promise<PrepareResult>
>();

const prepare = (request: AppSsrRequest): Promise<PrepareResult> => {
  let preparation = preparations.get(request);
  if (!preparation) {
    preparation = prepareRequest(request);
    preparations.set(request, preparation);
  }
  return preparation;
};

export const appSsrRenderer: AppSsrRenderer = {
  query: async request => {
    const result = await prepare(request);
    if ('response' in result) {
      return {
        redirectLocation: result.response.headers.get('Location'),
        statusCode: result.response.status,
      };
    }
    return {redirectLocation: null, statusCode: result.statusCode};
  },
  render: async (request, options) => {
    const result = await prepare(request);
    if ('response' in result) {
      throw new Error(
        `SSR render called for a redirecting request: ${result.response.status}`,
      );
    }
    const {context, queryClient, session} = result;
    const ssrState: SsrState = {
      assets: request.assets,
      dehydratedState: dehydrate(queryClient),
      session,
    };
    return renderToPipeableStream(
      <AppDocument
        assets={request.assets}
        ssrState={ssrState}
      >
        <DocumentOriginProvider origin={new URL(request.url).origin}>
          <AppProviders
            analytics={createAnalytics(createNoopAnalyticsAdapter(), 'web')}
            i18n={createI18n('en-US')}
            initialSession={session}
            queryClient={queryClient}
            supabase={serverSupabase}
          >
            <StaticRouterProvider
              router={createAppStaticRouter(context)}
              context={context}
            />
          </AppProviders>
        </DocumentOriginProvider>
      </AppDocument>,
      options,
    );
  },
};
