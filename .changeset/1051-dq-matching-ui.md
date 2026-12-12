---
"@eciperay/server": patch
"@eciperay/client": patch
"@eciperay/types": patch
"@eciperay/web": patch
---

Add the #1051 data-quality matching-confirmation flow and the UI flagging / Open Food Facts attribution surfaces. Below-threshold USDA / Open Food Facts candidates the lookup proposes for an ingredient are now persisted (migration 041) instead of discarded, and the admin Data Quality page gains a "Nutrition matches to confirm" section — inside the existing DQ queue, not a parallel flow — where each unconfirmed AI estimate can be confirmed onto a proposed source entry (the stored values upgrade in place to that entry's real-source values, healing every recipe and meal that uses the ingredient) or kept as an estimate (the settled row is not re-proposed). New admin endpoints `POST /admin/data-quality/nutrition-matches/:nutritionId/confirm` and `/reject` back the section, and the DQ payload carries the pending matches. For flagging/attribution: the recipe nutrition disclaimer now explicitly flags AI-estimated values as estimates (never measured data) and carries the Open Food Facts ODbL attribution when OFF values contributed; meal and meal-plan totals now receive the stored per-recipe / per-ingredient provenance flags through the meal/plan loaders (previously dropped) and the shared summary line appends "includes AI-estimated values" and/or "includes Open Food Facts data (ODbL)" wherever it renders. No bulk backfill: existing recipes and meals keep their stored values and disclaimers until their next edit or refresh.
