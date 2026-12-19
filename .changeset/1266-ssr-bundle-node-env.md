---
"@eciperay/server": patch
---

Define `process.env.NODE_ENV` as `"production"` when building the SSR bundle (#1266): the bundle previously left every NODE_ENV check in the web/design-system graph as a runtime lookup, so the development branches of React and other libraries shipped and loaded alongside the production ones — the first SSR document render grew the server process by ~550MB RSS. With the value baked in at bundle time, esbuild drops the dev branches from the bundle entirely.
