---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Migrate UnifiedLandingPage from @spudly/ui into @eciperay/client (#1022, DS #1137 page-migration program): the page's full implementation is copied from the DS page source into packages/client — the guest and signed-in leads, the recipe rail, and the feature showcases (with their examples carousel and comparison) as internal modules beside it, composed from @spudly/ui's package-root widget exports; the genuinely reused RecipeRow stays behind the @spudly/ui root export. Web's UnifiedLandingPage host now imports the page from @eciperay/client, so the DS original and its export can be deleted on the DS side. No behavior change.
