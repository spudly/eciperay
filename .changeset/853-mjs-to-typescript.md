---
"@eciperay/server": patch
---

Convert the remaining `.mjs` scripts to TypeScript run with tsx (#853): `packages/server/scripts/buildSsrBundle.ts` (invoked via `tsx` from `build:ssr`), the root `scripts/i18nDedupeCatalogs.ts` (invoked via `tsx` from the root `i18n:dedupe` script and both hosts' `i18n:extract` scripts), and the SSR test fixtures `fakeSsrBundle.ts` / `renderRecipes.ts`, which the server Jest suite loads directly. Behavior is unchanged; the built SSR bundles are still emitted as `dist-ssr/*.mjs`, and the SSR loader now resolves the sibling recipes bundle with the named bundle's own extension so the `.ts` fixtures and the built `.mjs` bundle both work. tsx was already a dependency of the root and server packages, so no dependency changes were needed.
