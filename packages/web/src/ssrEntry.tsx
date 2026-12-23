import {
  createAnalytics,
  createNoopAnalyticsAdapter,
  createSupabaseClient,
  queryKeys,
  resolveLocale,
  type SupportedLocale,
} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';
import {
  defaultShouldDehydrateQuery,
  dehydrate,
  QueryClient,
} from '@tanstack/react-query';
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
import {
  parseAcceptLanguage,
  readLocaleFromCookieHeader,
} from './lib/localePreference.js';
import type {AppSsrRequest} from './lib/ssrContract.js';
import {resolveSsrSession} from './lib/ssrSession.js';
import {snapshotSession, type SsrState} from './lib/ssrState.js';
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
// here is a server instance (no browser storage), injected through
// the provider tree: shared modules never reach for the browser
// singleton, so this graph loads in Node with no browser globals.
const serverSupabase = createSupabaseClient({
  url: SUPABASE_URL,
  anonKey: SUPABASE_ANON_KEY,
  persistSession: false,
});

type PrepareResult =
  | {response: Response}
  | {
      context: StaticHandlerContext;
      locale: SupportedLocale;
      queryClient: QueryClient;
      session: Session | null;
      statusCode: number;
    };

// The locale a request renders in (#984): the visitor's explicit
// preference first (the locale cookie the browser entry persists),
// then the request's Accept-Language candidates, then the default —
// the same resolution the browser entry runs, so the document the
// server renders and the tree the client hydrates agree.
const resolveRequestLocale = (request: AppSsrRequest): SupportedLocale =>
  resolveLocale(
    readLocaleFromCookieHeader(request.cookieHeader),
    parseAcceptLanguage(request.acceptLanguage),
  );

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
  const session = await resolveSsrSession(serverSupabase, request.cookieHeader);
  const queryClient = new QueryClient({
    defaultOptions: {queries: {staleTime: 30_000, retry: 1}},
  });
  // The API origin comes from the server's own configuration, never
  // from the request (#984): the document URL names the public
  // origin the visitor used, which an arbitrary Host header could
  // otherwise steer credentialed server-side fetches to.
  const loaderContext: SsrLoaderContext = {
    apiBaseUrl: absoluteApiBaseUrl(request.apiOrigin, API_BASE_URL),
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
    locale: resolveRequestLocale(request),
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
    const {context, locale, queryClient, session} = result;
    const ssrState: SsrState = {
      assets: request.assets,
      // The landing's recently-viewed query is never dehydrated
      // (#1380): its data is the viewer's browser-local history,
      // which the landing loader deliberately does not prefetch —
      // a server render can only resolve it to an empty list, and
      // dehydrating that empty success would hand the client a
      // fresh cache entry that suppresses its real history fetch
      // after hydration. Left out, the client fetches it on
      // hydration, as it did before the suspense conversion.
      dehydratedState: dehydrate(queryClient, {
        shouldDehydrateQuery: query =>
          defaultShouldDehydrateQuery(query) &&
          JSON.stringify(query.queryKey) !==
            JSON.stringify(queryKeys.recipes('home-recently-viewed')),
      }),
      locale,
      // Only the credential-free snapshot is serialized (#984); the
      // full session stays in memory for this render.
      session: session === null ? null : snapshotSession(session),
    };
    return renderToPipeableStream(
      <AppDocument
        assets={request.assets}
        lang={locale}
        ssrState={ssrState}
      >
        <DocumentOriginProvider origin={new URL(request.url).origin}>
          <AppProviders
            analytics={createAnalytics(createNoopAnalyticsAdapter(), 'web')}
            i18n={createI18n(locale)}
            initialSession={session}
            queryClient={queryClient}
            supabase={serverSupabase}
          >
            {/* hydrate={false}: the provider's default hydration
                script (window.__staticRouterHydrationData) renders
                INSIDE this document tree, immediately before
                Tamagui's portal-host element — the client tree has
                no script there, so document hydration mismatched
                on it and React threw #418 on every page (the live
                e2e failure on PR #1242). The script carries
                nothing this app needs: every SSR loader returns
                null (its data travels in the dehydrated query
                cache in the SSR state element below) and is a
                no-op under the browser router, so the browser
                router starting without router hydration data is
                equivalent. */}
            <StaticRouterProvider
              hydrate={false}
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
