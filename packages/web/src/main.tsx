import {resolveLocale} from '@eciperay/client';
import {hydrate, QueryClient} from '@tanstack/react-query';
import {StrictMode} from 'react';
import {createRoot, hydrateRoot} from 'react-dom/client';
import {createBrowserRouter, RouterProvider} from 'react-router-dom';

import {AppDocument} from './components/AppDocument.js';
import {AppProviders} from './components/AppProviders.js';
import {createI18n} from './i18n/i18n.js';
import {analytics, startWebAnalytics} from './lib/analytics.js';
import {onAuthenticated, onSignedOut} from './lib/authSessionLifecycle.js';
import {DocumentOriginProvider} from './lib/documentOrigin.js';
import {feedbackShortcutStorage} from './lib/feedbackShortcutStorage.js';
import {
  readLocaleCookie,
  writeLocaleCookie,
} from './lib/localePreference.js';
import {
  parseSsrState,
  sessionFromSnapshot,
  SSR_STATE_ELEMENT_ID,
} from './lib/ssrState.js';
import {supabase} from './lib/supabase.js';
import {router} from './routes/router.js';

// The Tamagui configuration CSS ships as a static file from the DS
// (#1327, DS #1254) instead of being inlined into every SSR document:
// importing it ahead of the app's own CSS lets Vite fold it into the
// content-hashed bundle stylesheet, and the TAMAGUI_DID_OUTPUT_CSS
// define (vite.config.ts + the SSR bundle) stops TamaguiProvider
// from emitting the same block inline.
import '@spudly/ui/styles/eciperay.css';
import './index.css';

// A server-rendered document carries the state the server rendered
// with (#984): the session snapshot it resolved from the request
// cookie and the query cache its route loaders filled. Hydrating
// with both makes this entry's first render the render the server
// already made — no auth-loading flash, no duplicate fetch. A
// client-only document (the SPA fallback) has no state element and
// starts cold, as before.
const stateElement = document.getElementById(SSR_STATE_ELEMENT_ID);
const ssrState = stateElement?.textContent
  ? parseSsrState(stateElement.textContent)
  : undefined;

// The locale (#984): a server-rendered document names the locale it
// rendered in, and the client adopts it so hydration matches; a
// client-only document resolves from the persisted preference, then
// the browser's languages. Either way the resolved locale is
// persisted, so later SSR requests render in the same locale.
const locale =
  ssrState?.locale ?? resolveLocale(readLocaleCookie(), navigator.languages);
writeLocaleCookie(locale);
const i18n = createI18n(locale);

// Browser bootstrap (#984): the analytics module is shared with the
// SSR bundle's graph, so its consent application and storage
// listener live behind this explicit start, called only here.
startWebAnalytics();

const queryClient = new QueryClient({
  defaultOptions: {queries: {staleTime: 30_000, retry: 1}},
});

const root = document.getElementById('root');
if (root) {
  // Route-level lazy() (#1325): the browser router resolves the
  // initial route's page chunk asynchronously. For a server-rendered
  // document, hydrating before that resolution lands would make the
  // client's first render a router fallback instead of the page the
  // server rendered — a hydration mismatch (#418 class). Wait for
  // the router to finish initializing (its initial lazy + loader
  // pass) before hydrating; a client-only document has nothing to
  // match, so it renders immediately as before.
  const browserRouter = router as ReturnType<typeof createBrowserRouter>;
  if (ssrState && root.hasChildNodes() && !browserRouter.state.initialized) {
    await new Promise<void>(resolve => {
      const unsubscribe = browserRouter.subscribe(state => {
        if (state.initialized) {
          unsubscribe();
          resolve();
        }
      });
      if (browserRouter.state.initialized) {
        unsubscribe();
        resolve();
      }
    });
  }
  if (ssrState) {
    hydrate(queryClient, ssrState.dehydratedState);
  }
  const app = (
    <StrictMode>
      <AppProviders
        analytics={analytics}
        feedbackStorage={feedbackShortcutStorage}
        i18n={i18n}
        initialSession={
          ssrState
            ? ssrState.session === null
              ? null
              : sessionFromSnapshot(ssrState.session)
            : undefined
        }
        onAuthenticated={onAuthenticated}
        onSignedOut={onSignedOut}
        queryClient={queryClient}
        supabase={supabase}
      >
        <RouterProvider
          router={router as ReturnType<typeof createBrowserRouter>}
        />
      </AppProviders>
    </StrictMode>
  );
  // Every page is server-rendered (#984) as a full document, so a
  // server-rendered page is hydrated as a document: the client's
  // tree is the tree the server rendered — head, state script, and
  // bundle tags included — not just the root element's contents.
  // A client-only document (the SPA fallback) carries no SSR state;
  // it hydrates or renders into the root element, as before.
  if (ssrState && root.hasChildNodes()) {
    hydrateRoot(
      document,
      <AppDocument
        assets={ssrState.assets}
        lang={locale}
        ssrState={ssrState}
      >
        <DocumentOriginProvider origin={window.location.origin}>
          {app}
        </DocumentOriginProvider>
      </AppDocument>,
    );
  } else if (root.hasChildNodes()) {
    hydrateRoot(root, app);
  } else {
    createRoot(root).render(app);
  }
}
