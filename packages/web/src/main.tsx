import {resolveLocale} from '@eciperay/client';
import {hydrate, QueryClient} from '@tanstack/react-query';
import {StrictMode} from 'react';
import {createRoot, hydrateRoot} from 'react-dom/client';
import {createBrowserRouter, RouterProvider} from 'react-router-dom';

import {AppProviders} from './components/AppProviders.js';
import {createI18n} from './i18n/i18n.js';
import {analytics} from './lib/analytics.js';
import {onAuthenticated, onSignedOut} from './lib/authSessionLifecycle.js';
import {feedbackShortcutStorage} from './lib/feedbackShortcutStorage.js';
import {parseSsrState, SSR_STATE_ELEMENT_ID} from './lib/ssrState.js';
import {supabase} from './lib/supabase.js';
import {router} from './routes/router.js';

import './index.css';

const i18n = createI18n(resolveLocale(null, navigator.languages));

const queryClient = new QueryClient({
  defaultOptions: {queries: {staleTime: 30_000, retry: 1}},
});

const root = document.getElementById('root');
if (root) {
  // A server-rendered document carries the state the server rendered
  // with (#984): the session it resolved from the request cookie and
  // the query cache its route loaders filled. Hydrating with both
  // makes this entry's first render the render the server already
  // made — no auth-loading flash, no duplicate fetch. A client-only
  // document (the SPA fallback) has no state element and starts
  // cold, as before.
  const stateElement = document.getElementById(SSR_STATE_ELEMENT_ID);
  const ssrState = stateElement?.textContent
    ? parseSsrState(stateElement.textContent)
    : undefined;
  if (ssrState) {
    hydrate(queryClient, ssrState.dehydratedState);
  }
  const app = (
    <StrictMode>
      <AppProviders
        analytics={analytics}
        feedbackStorage={feedbackShortcutStorage}
        i18n={i18n}
        initialSession={ssrState?.session}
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
  // Every page is server-rendered (#984): a document the server
  // rendered arrives with content inside #root and is hydrated; an
  // empty root is a client-only document and renders fresh.
  if (root.hasChildNodes()) {
    hydrateRoot(root, app);
  } else {
    createRoot(root).render(app);
  }
}
