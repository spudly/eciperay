---
"@eciperay/client": patch
"@eciperay/web": patch
---

Migrate PayPage from @spudly/ui into @eciperay/client (#1015, DS #1137 page-migration program): the page's one host home is now packages/client, with its stories and test beside it, and web's PayPage route page imports the page from @eciperay/client instead of @spudly/ui. No behavior change — the host copy delegates to the same DS page view with the same props.
