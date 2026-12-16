---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Migrate RouteErrorPage from @spudly/ui into @eciperay/client (#1019, DS #1137 page-migration program): the page's full implementation is copied from the DS page source into packages/client, composed from @spudly/ui's package-root widget exports, with its fixtures, stories, and test beside it. Web's RouteErrorView and AdminGuard and native's RouteErrorPage stories now import the page from @eciperay/client, so the DS original and its export can be deleted on the DS side. No behavior change — the copy renders the same variants, voice copy, and recovery action as the DS page.
