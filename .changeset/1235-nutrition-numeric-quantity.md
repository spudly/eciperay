---
'@eciperay/server': patch
---

Fix production nutrition computation failing for every new and edited recipe (#1235). `ingredients.quantity` is a Postgres `numeric` column, which node-pg returns as a string; `fetchVersionIngredients` cast it to `number` without coercing, so `unitToGrams`' `Number.isFinite` guard rejected every ingredient's quantity, the per-ingredient sum had zero contributing ingredients, and the refresh marked the recipe `nutritionStatus: failed`. `fetchVersionIngredients` now coerces the quantity to a real number (non-numeric values become null, i.e. non-contributing) at the database boundary where the declared row type becomes true.
