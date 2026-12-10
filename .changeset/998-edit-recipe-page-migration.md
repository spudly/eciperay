---
"@eciperay/client": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Migrate EditRecipePage from @spudly/ui into eciperay (#998, DS #1137 program): the page's single host copy — page, fixtures, stories, and a dedicated per-page test — now lives in `packages/client/src`, exported from `@eciperay/client`'s public entry, following the #1033 pattern. Web's EditRecipePage host wrapper and native's EditRecipeScreen now import the page from `@eciperay/client`; no host import of the page from `@spudly/ui` remains. The client module delegates to the DS-exported page view (the DS page's widgets are not package exports), so behavior is preserved exactly.
