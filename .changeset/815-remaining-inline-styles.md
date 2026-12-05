---
"@eciperay/app": patch
"@eciperay/web": patch
---

Burn down the remaining four `no-page-styling` inline-style violations from #815, now that @spudly/ui 16.3.0 ships the surfaces they waited on: CookingModeParts mounts the DS SwipeShellView (#982) instead of a host View with a flex style, MealPlanDrag and SortableDragHandle render the DS DragActivatorView (#983) with drag state as semantic props instead of a hand-styled host button, and the web RecipesPage passes its "Recipes" heading through the DS page's signed-in `title` prop (#984) instead of a token-styled host `<h1>`. Their per-file overrides in `eslint.config.ts` section 10c are removed, completing the #815 burn-down.
