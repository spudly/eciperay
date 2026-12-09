---
"@eciperay/server": patch
---

Meals page loads in constant time regardless of meal, member, and plan-entry counts (#958): `listMealsForUser` no longer calls `loadMealDetail` once per meal in a serial loop, `loadMealDetail` no longer loads member recipes one at a time (loadAccessibleRecipe, then loadRecipeRowIgnoringAccess + userHasShareAccess per member), and `loadMealPlanDetail` no longer loads each plan entry serially. All three paths now use the #644 batching pattern — a constant number of `any($1)` queries (meals, meal members, meal ingredients, recipes, share access), grouped in memory and assembled with the same toMember / toIngredientMember mappings and nutrition aggregation helpers — so returned payloads are unchanged. Query-counting tests cover the meals list, the meal detail, and the meal-plan detail paths.
