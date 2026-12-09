---
"@eciperay/web": patch
"@eciperay/app": patch
---

Migrate AddRecipeMenuPage from @spudly/ui into the host (#992, DS #1137 program): the page, its stories, and its voice test are copied from spudly/design-system `main` into both host packages (web `src/pages/`, native `src/screens/`), the DS relative widget imports become `@spudly/ui` imports, and AddPage/AddScreen now render the host-local copies. Behavior preserved.
