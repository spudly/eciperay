---
'@eciperay/client': patch
---

Migrate RecipesPage fully into @eciperay/client (#1018, DS #1137): the host
module is now the full implementation copied from the design-system page source
instead of a thin wrapper delegating to @spudly/ui, so nothing in eciperay
imports the page from @spudly/ui anymore. Internal page scaffolding consumed
only through this page copied into the host with it — BoundedList and
useCatalogPagination; genuinely reused views (CatalogHeader, EmptyState,
RecipeBrowseSwitcherView), RecipeRow, BigFooterShell, and all widgets stay
behind the @spudly/ui subpath exports. Behavior, tests, and stories are
preserved by the copy.
