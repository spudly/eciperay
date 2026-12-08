---
'@eciperay/app': patch
'@eciperay/client': patch
'@eciperay/web': patch
---

Complete the RecipeDetailPage rework adoption (#869, DS #1067): the
recipe detail hosts (web owner, web guest, and the app) now pass the
comments section through the client's new
`toRecipeDetailPageCommentsProps` stripper, which drops the composer
members from the hook's view-model before the props reach
@spudly/ui's RecipeDetailPage. The standalone comment form is gone
from the detail page — the page spreads its comments prop straight
into RecipeCommentsView, which renders a composer whenever `onPost`
is present, so passing the hook's props through untouched kept the
form alive. Writing a comment now happens only inside the log-a-cook
flow, where the form's rating and comment (its notes field) submit
together as one cook log; the comments section itself renders only
when the recipe already has comments, and editing/deleting an
existing comment stays. The hero star-overlay ratings and the
servings pill + sheet selectors were already adopted with the
@spudly/ui v17 contract (#891); this change removes the last
in-flow remnant of the old page.
