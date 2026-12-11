---
"@eciperay/server": patch
---

Add the per-ingredient nutrition cache storage (#1051, tranche 1). Migration 039 creates the shared `ingredient_nutrition` table — one row per normalized ingredient name, reused across recipes and meals — with per-100g values (fiber and sugar nullable, since Open Food Facts sometimes lacks them), full provenance on every value (`usda_fdc` / `open_food_facts` / `ai-estimate`, plus the FDC id or OFF code, USDA dataset, and brand), and match bookkeeping for the Data Quality confirmation flow. `ingredients` and `meal_ingredients` gain a nullable `nutrition_id` link, and `recipe_versions` / `meal_ingredients` gain denormalized `nutrition_has_ai_estimate` / `nutrition_has_off` flags whose defaults describe legacy rows accurately. No backfill: existing values are untouched until their next refresh. The USDA/OFF/AI lookup chain that fills the cache lands in later tranches.
