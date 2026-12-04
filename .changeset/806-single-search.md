---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
'@eciperay/server': patch
---

Adopt the single-search DS release (@spudly/ui 16.2.0, DS #973): the header search is now the one search field for recipes — it carries the placeholder and the inline search-syntax help trigger (the #611 grammar, supplied as host data from @eciperay/client's new `recipeSearchHelp`), and submitting it from any page navigates to /recipes with the query applied (#829's host half). The recipes page no longer renders or receives its own search field or filter controls: filtering lives in the search query's syntax, which the server already parses. Host page-level search/filter wiring is removed from the web RecipesPage (both variants), the app RecipesListView, and the SSR recipes-page builders; the SSR shell supplies the header search's placeholder and help data in the server render.
