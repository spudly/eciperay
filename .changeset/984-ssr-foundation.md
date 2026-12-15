---
"@eciperay/server": patch
"@eciperay/web": patch
---

SSR foundation for full-app SSR (#984, tranche T1): the web provider stack moves out of the client entry into a shared `AppProviders` tree that takes its environment-specific instances as props (usable server-side), and the route definitions become a single `routes` tree. The router module exports the environment-appropriate router — a browser router in the browser, React Router's static handler on the server — and the Express server renders every page through that static handler (`packages/web/src/ssrEntry.tsx`, bundled as the one `renderApp.mjs` SSR bundle): there is no per-route SSR table and no page is excluded from server rendering. The client entry hydrates any root the server rendered and client-renders empty roots. There is now ONE recipe route: the canonical `/recipe/:id/:slug?` permalink renders the unified recipe page, and `/recipes/:recipeId/:slug?` only redirects to it. No visible change beyond that redirect.
