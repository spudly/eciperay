---
"@eciperay/client": patch
---

Add the unified landing page's data layer (#832, tranche 1): `homeRecipeRailQueryOptions` fetches the landing recipe rail — public recipes only, for guests and signed-in users alike, highest-rated first with recency as the tiebreak (the public endpoint's `rating` sort), one rail-sized page (`HOME_RECIPE_RAIL_COUNT`) — and `homeTodaysMealPlanQueryOptions` (with `mealPlanCoversDay` / `selectMealPlanForDay`) resolves the signed-in lead's meal plan: the most recently updated plan covering the day, with that day's entries grouped by the shared #539 day semantics. The unified page composition itself is design-system work (tracked in spudly/design-system); this tranche ships only the host data the page will consume.
