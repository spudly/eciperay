---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Migrate MealCookingModePage from @spudly/ui into @eciperay/client (#1009, DS #1137 page-migration program): the page's one host home is now packages/client, with its fixtures, stories, and test beside it, and web's MealCookingModePage route page and native's MealCookingModeScreen import the page from @eciperay/client instead of @spudly/ui. No behavior change — the host copy delegates to the same DS page view with the same props.
