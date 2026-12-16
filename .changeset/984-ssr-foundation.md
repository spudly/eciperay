---
"@eciperay/client": patch
"@eciperay/server": patch
"@eciperay/web": patch
---

Full-app SSR (#984, tranche T1): the web provider stack moves out of the client entry into a shared `AppProviders` tree that takes its environment-specific instances as props (usable server-side), and the route definitions become a single `routes` tree. The router module exports the environment-appropriate router — a browser router in the browser, React Router's static handler on the server — and the Express server renders every page through that static handler (`packages/web/src/ssrEntry.tsx`, bundled as the one `renderApp.mjs` SSR bundle): there is no per-route SSR table and no page is excluded from server rendering. The render is a complete HTML document produced by the React tree — per-page title, meta, canonical, and JSON-LD included — streamed straight to the response; the client entry hydrates it with the session and query cache the server rendered with, both carried in the document. The recipe route's loader supplies the server render's data, answers the canonical-slug redirect itself (the bare-ID form included), and gives missing or private recipes their real 404/403 status. There is now ONE recipe route: the canonical `/recipe/:id/:slug?` permalink renders the unified recipe page, and `/recipes/:recipeId/:slug?` only redirects to it. No visible change beyond that redirect.
