---
"@eciperay/app": patch
"@eciperay/web": patch
---

Burn down five of the nine remaining `no-page-styling` inline-style violations from #815: RecipeDetailView and RecipesScreen return their DS pages directly (the pages' own roots are the bounded flex frames), the web hosts' hidden file inputs (ImportImagePage, ProfilePage) use the `hidden` attribute instead of `display: none`, and AuthConfirmation intercepts its placeholder back link with a capture-phase click listener instead of a `display: contents` wrapper. Their per-file overrides in `eslint.config.ts` section 10c are removed. The other four files (CookingModeParts, MealPlanDrag, SortableDragHandle, RecipesPage) keep their overrides until @spudly/ui grows the surfaces they need — see #815.
