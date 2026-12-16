---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Migrate AdminPage from @spudly/ui into @eciperay/client (#1023, DS #1137 page-migration program): the page's full implementation is copied from the DS page source into packages/client, composed from @spudly/ui's package-root widget exports, with its fixtures, stories, and test beside it. Web's AdminPage route page — the local host page that imported the view from @spudly/ui — now imports the page from @eciperay/client, completing the switch-over, so the DS original and its export can be deleted on the DS side. No behavior change — the copy renders the same admin nav and section link cards as the DS page.
