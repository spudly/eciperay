---
"@eciperay/client": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Migrate ManualEntryPage from @spudly/ui into eciperay (#1008, DS #1137 program): the page's single host copy — page, fixtures, stories, and a dedicated per-page test — now lives in `packages/client/src`, exported from `@eciperay/client`'s public entry, following the #1033 pattern. Web's ManualEntryPage wrapper and native's ManualEntryScreen now import the page from `@eciperay/client`; no host import of the page from `@spudly/ui` remains. The client module delegates to the DS-exported page view (the DS page's widgets are not package exports), so behavior is preserved exactly.
