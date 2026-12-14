---
"@eciperay/server": patch
"@eciperay/web": patch
---

SSR foundation for full-app SSR (#984, tranche T1): the web provider stack moves out of the client entry into a shared `AppProviders` tree that takes its environment-specific instances as props (usable server-side), the route definitions become a single `routes` tree shared by the browser router and a new static route tree (`createStaticHandler`/`createStaticRouter`), and the client entry hydrates a root the full-app SSR document marks as pre-rendered while keeping the plain client render for every other root. On the server, the SSR wiring generalises into a per-route table (`ssrRouteTable`) that `attachSsrRoutes` attaches and the SSR bundle build iterates. No visible change.
