---
"@eciperay/server": patch
"@eciperay/types": patch
"@eciperay/client": patch
---

Own-library browse modes foundation (#794, tranche 3): the recipe list gains a real server-side `title` sort (`sort=title&sortDir=asc` orders by case-insensitive title across pages, on the own, shared-with-me, and public lists) so the A–Z view groups the whole library instead of one client-fetched page, and a new `GET /recipes/ingredient-names` endpoint returns the distinct ingredient names across the requester's own + shared + saved recipes (saved recipes contribute only while public, per the tranche-1 visibility guard) for the By-ingredient picker. The client gains `recipes.listIngredientNames`, a user-scoped `queryKeys.ingredientNames`, and the tested browse-mode grouping layer (`groupRecipesByTag` for Categories, `groupRecipesByFirstLetter` for A–Z, `RecipeBrowseMode` + `parseRecipeBrowseMode` for #468-style location-state persistence). Rendering the modes in the hosts is gated on spudly/design-system#1140 (RecipesPage grouped own sections + browse-mode switcher contract, filed with this tranche — the DS is pages-only, so hosts cannot compose grouped sections themselves); the hosts adopt it via a version bump when it lands.
