---
"@eciperay/client": patch
"@eciperay/app": patch
---

Migrate HomePage from @spudly/ui into eciperay (#1001, DS #1137 program): the page's single host copy — page, fixtures, stories, and a dedicated per-page test — now lives in `packages/client/src`, exported from `@eciperay/client`'s public entry, following the #1033 pattern. Native's HomeScreen now imports the page from `@eciperay/client`; no host import of the page from `@spudly/ui` remains (web has no HomePage consumer — its `/` route renders the unified landing page since #832). The client module delegates to the DS-exported page view (the DS page's widgets are not package exports), so behavior is preserved exactly.
