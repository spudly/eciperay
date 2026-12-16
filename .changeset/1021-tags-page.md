---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Migrate TagsPage from @spudly/ui into @eciperay/client (#1021, DS #1137 page-migration program): the page's one host home is now packages/client, carrying the full implementation copied from the DS page source and composed from @spudly/ui's package-root widget exports, with its fixtures, stories, and test beside it. Web's TagsPage route page and native's TagsScreen already import the page from @eciperay/client; the client module now carries the implementation itself instead of delegating to the DS-exported view, so the DS original and its export can be deleted on the DS side (spudly/design-system#1164). No behavior change — the copy renders the same layout, actions, and loading skeleton as the DS page.
