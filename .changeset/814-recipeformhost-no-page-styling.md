---
"@eciperay/web": patch
---

Burn down the web RecipeFormHost's `no-page-styling` violations (#814): the ingredient-links section, linking walk-through, tips editor, and pending-image / crop dialogs now render through @spudly/ui's RecipeFormPage data props (`ingredientLinks`, `ingredientLinking`, `tips`, `pendingImage`, `imageCrop` — DS #1056, the pattern the app RecipeForm adopted for #813) instead of host-rendered sections and dialogs with inline styles, the hidden file inputs use the `hidden` attribute (the #815 non-style mechanism), and the file's per-file overrides in `eslint.config.ts` sections 10c and 10i are removed. Tips reorder by drag through the DS editor (the move up / down buttons are retired, per the DS editor's design), and the crop dialog's move / resize steps go through the DS view's nudge / grow / shrink actions.
