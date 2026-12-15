import {resolveLocale} from '@eciperay/client';
import {QueryClient} from '@tanstack/react-query';
import {StrictMode} from 'react';
import {createRoot, hydrateRoot} from 'react-dom/client';
import {createBrowserRouter, RouterProvider} from 'react-router-dom';

import {AppProviders} from './components/AppProviders.js';
import {createI18n} from './i18n/i18n.js';
import {analytics} from './lib/analytics.js';
import {onAuthenticated, onSignedOut} from './lib/authSessionLifecycle.js';
import {feedbackShortcutStorage} from './lib/feedbackShortcutStorage.js';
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
