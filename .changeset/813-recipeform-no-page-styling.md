---
"@eciperay/app": patch
---

Burn down the app RecipeForm's `no-page-styling` violations (#813): the tips editor, ingredient-links section, linking walk-through, and pending-image / crop dialogs now render through @spudly/ui's RecipeFormPage data props (`tips`, `ingredientLinks`, `ingredientLinking`, `pendingImage`, `imageCrop` — DS #1056) instead of the host's Tamagui composition and inline styles, and the file's per-file overrides in `eslint.config.ts` sections 10c and 10e are removed.
