---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Migrate ShoppingListPage from @spudly/ui into @eciperay/client (#1020, DS #1137 page-migration program): the page's full implementation is copied from the DS page source into packages/client, composed from @spudly/ui's package-root widget exports, with its fixtures, stories, and test beside it. Web's ShoppingListPage route page and native's ShoppingListScreen now import the page from @eciperay/client, so the DS original and its export can be deleted on the DS side. No behavior change — the copy renders the same lines, loading skeleton, and empty state as the DS page.
