---
"@eciperay/web": patch
"@eciperay/app": patch
---

Migrate AddRecipeMenuPage from @spudly/ui into the host (#992, DS #1137 program): the page, its stories, and its voice test are copied from spudly/design-system `main` into both host packages (web `src/pages/`, native `src/screens/`), and AddPage/AddScreen now render the host-local copies. The host copies delegate to the DS-exported page view — @spudly/ui exports pages only from its root, so the DS page's widgets (BigFooterShell, OptionCard, ScreenContainer, Text) are not importable by the host copy. Behavior preserved.
