import {resolveLocale} from '@eciperay/client';
import {QueryClient} from '@tanstack/react-query';
import {StrictMode} from 'react';
import {createRoot, hydrateRoot} from 'react-dom/client';
import {RouterProvider} from 'react-router-dom';

import {AppProviders} from './components/AppProviders.js';
import {createI18n} from './i18n/i18n.js';
import {analytics} from './lib/analytics.js';
import {onAuthenticated, onSignedOut} from './lib/authSessionLifecycle.js';
import {feedbackShortcutStorage} from './lib/feedbackShortcutStorage.js';
import {isSsrPreRenderedRoot} from './lib/isSsrPreRenderedRoot.js';
import {supabase} from './lib/supabase.js';
import {router} from './routes/router.js';

import './index.css';

const i18n = createI18n(resolveLocale(null, navigator.languages));

const queryClient = new QueryClient({
  defaultOptions: {queries: {staleTime: 30_000, retry: 1}},
});

const root = document.getElementById('root');
if (root) {
  const app = (
    <StrictMode>
      <AppProviders
        analytics={analytics}
        feedbackStorage={feedbackShortcutStorage}
        i18n={i18n}
        onAuthenticated={onAuthenticated}
        onSignedOut={onSignedOut}
        queryClient={queryClient}
        supabase={supabase}
      >
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>
  );
  // #984 tranche T1: hydrate when the full-app SSR document
  // pre-rendered this root (it marks the root — see
  // isSsrPreRenderedRoot); every other root, including the bespoke
  // SSR routes' fragments, keeps the client render it has today.
  if (isSsrPreRenderedRoot(root)) {
    hydrateRoot(root, app);
  } else {
    createRoot(root).render(app);
  }
}
