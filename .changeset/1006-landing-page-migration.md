---
"@eciperay/client": patch
---

Migrate LandingPage from @spudly/ui into eciperay (#1006, DS #1137 program): the page's single host copy — page, fixtures, stories, and a dedicated per-page test — now lives in `packages/client/src`, exported from `@eciperay/client`'s public entry, following the #1033 pattern. No host route renders the page yet (web's `/` route renders the unified landing page since #832, and native never had a LandingPage consumer), so no host rewiring applies. The client module delegates to the DS-exported page view (the DS page's widgets and banner views are not package exports), so behavior is preserved exactly.
