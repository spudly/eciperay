---
"@eciperay/server": patch
"@eciperay/types": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Meal cook mode now shows ingredients (#963): the meal cook plan carries a per-step scaled-ingredients panel on each timeline step — the step's linked ingredients, scaled to the servings the meal cooks that member recipe at, composed server-side by `buildMealCookPlan` exactly as recipe cook mode computes them (#643), including the mise en place gathering of unreferenced ingredients on a linked recipe's first step and an explicit no-panel marker for linked steps that use no ingredients. `MealTimelineStep` gains the optional `ingredients` field in the DS `CookingModePageIngredients` shape (`heading` + `lines`), and both hosts (web `MealCookingModePage`, app `MealCookingModeScreen`) pass each step's panel through to `MealCookingModePage` unchanged, so meal steps render their panel just like recipe steps.
