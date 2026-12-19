---
"@eciperay/web": patch
---

Web routes now load at route level (#1325): every page component resolves through React Router's route-level `lazy()`, so the production build emits per-route chunks and the initial load ships the shell plus the current route's code instead of every route in one bundle. SSR resolves the matched route's chunk during the static handler's query and the client entry waits for the router's initial resolution before hydrating, so server-rendered pages hydrate with the same first render as before. The web build also treats @spudly/ui modules as side-effect-free for tree-shaking, since the package declares no sideEffects field and its root barrel re-exports every page.
