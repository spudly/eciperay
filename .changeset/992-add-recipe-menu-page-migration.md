---
"@eciperay/web": patch
---

Migrate AddRecipeMenuPage from @spudly/ui into the host (#992, DS #1137 program): the page, its stories, and its voice test are copied from spudly/design-system `main` into the single web host module (`packages/web/src/pages/`, with its fixtures beside it, once), and web's AddPage now renders that host-local copy. Native has no per-page host module: AddScreen composes the DS-exported page directly (the TagsScreen pattern), so no `@eciperay/app` files change and no app changeset is needed. The single host copy delegates to the DS-exported page view — @spudly/ui exports pages only from its root, so the DS page's widgets (BigFooterShell, OptionCard, ScreenContainer, Text) are not importable by the host copy; the delegation stays until @spudly/ui 17.1.0 ships the widget exports (DS #1150). Behavior preserved.
