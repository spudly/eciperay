import {useAuth} from '@eciperay/client';

import {RecipesPage} from '../pages/RecipesPage.js';

import {AppShell} from './AppShell.js';

// The ONE unified browse route (#622, Stephen's decisions
// 2026-11-21 and 2026-11-23: /recipes survives and /discover is
// removed entirely — no route, no redirect; and the pages and
// shell underneath are unified too, not just the route). Every
// viewer gets the same host RecipesPage inside the same AppShell
// at the same URL: the page branches on auth (signed-in -> own +
// shared + discovery sections; signed-out -> public-only
// rendering), and the shell handles both signed-in and signed-out
// users. The server renders /recipes as a complete document — the
// matching variant (public, or signed-in when the session cookie
// authenticates) including the shell header, streamed inside the
// built SPA document (see packages/server/src/routes/ssr/
// serveRecipesPage.ts) — and the client takes over at the same URL
// once it loads, re-rendering with live callbacks.
export const RecipesRoute = () => {
  const {isLoading} = useAuth();

  // #667: while auth resolves, render nothing — the unified page mounts
  // once auth settles (its own sections carry their loading states);
  // the retired local spinner gate is gone.
  if (isLoading) {
    return null;
  }

  return (
    <AppShell>
      <RecipesPage />
    </AppShell>
  );
};
