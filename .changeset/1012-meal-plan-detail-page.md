---
'@eciperay/client': patch
'@eciperay/app': patch
'@eciperay/web': patch
---

Migrate MealPlanDetailPage from @spudly/ui into @eciperay/client (#1012, DS
#1137 page-migration program): the page's one host home is now packages/client,
carrying the full implementation copied from the DS page source and composed
from @spudly/ui's package-root widget exports, with its fixtures, stories, and
test beside it. Web's MealPlanDetailPage route page and native's
MealPlanDetailScreen and MealPlanDetailView import the page from
@eciperay/client instead of @spudly/ui, so the DS original and its export can be
deleted on the DS side. No behavior change — the copy renders the same layout,
actions, and loading skeleton as the DS page.
