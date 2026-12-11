/**
 * The #1051 AI-estimate tier (tranche 3): when both USDA FoodData
 * Central and Open Food Facts miss an ingredient, ONE AI estimate is
 * generated for it and stored in the `ingredient_nutrition` cache
 * with provenance `ai-estimate` — never presented as measured data.
 *
 * The estimate is per-100g for the single ingredient (not a
 * whole-recipe guess like the legacy `estimateNutritionFromAi`), so
 * a stored estimate row has exactly the same shape as a USDA/OFF row
 * and the self-upgrade rule can replace it in place when a real
 * source later matches (see ingredientNutritionCache.ts).
 *
 * Generation happens exactly once per ingredient: the cache resolver
 * calls this only when no stored row exists. A stored estimate is
 * never regenerated — re-checks consult USDA/OFF only.
 */

import {anthropic, HAIKU} from '../anthropic.js';
import {AiIngredientNutritionResponseSchema, parseAiJson} from '../schemas.js';

import type {IngredientNutritionRow, Per100gValues} from './types.js';

const PROMPT_TEMPLATE = (name: string) =>
  `Estimate nutrition per 100g for the ingredient "${name}".
Return ONLY JSON: {"calories":n,"proteinG":n,"carbsG":n,"fatG":n,"fiberG":n,"sugarG":n,"sodiumMg":n,"disclaimer":"..."}`;

/** Injectable estimator shape, so cache tests never call the AI. */
export type AiIngredientEstimator = (name: string) => Promise<Per100gValues>;

export const estimateIngredientNutritionFromAi: AiIngredientEstimator =
  async (name: string) => {
    const response = await anthropic.messages.create({
      model: HAIKU,
      max_tokens: 512,
      messages: [{role: 'user', content: PROMPT_TEMPLATE(name)}],
    });
    const content = response.content[0];
    /* c8 ignore next 3 -- Claude returns non-text blocks only on API errors */
    if (content?.type !== 'text') {
      throw new Error('Unexpected Claude response');
    }
    const parsed = parseAiJson(
      AiIngredientNutritionResponseSchema,
      content.text,
    );
    return {
      caloriesKcal: parsed.calories,
      proteinG: parsed.proteinG,
      carbsG: parsed.carbsG,
      fiberG: parsed.fiberG,
      fatG: parsed.fatG,
      sodiumMg: parsed.sodiumMg,
      sugarG: parsed.sugarG,
    };
  };

/**
 * Map estimated per-100g values to the `ingredient_nutrition` insert
 * shape (migration 039) with the AI tier's provenance: no source
 * reference, dataset, brand, or matched source name — an estimate
 * traces to no measured entry, and the row must never claim one.
 * `matchStatus` is 'unconfirmed' when real-source candidates exist
 * but none cleared the auto-accept threshold (they stay pending for
 * the DQ confirmation tranche), otherwise 'auto'.
 */
export const toAiEstimateRow = (
  values: Per100gValues,
  name: string,
  normalizedName: string,
  matchStatus: 'auto' | 'unconfirmed',
  now: Date = new Date(),
): IngredientNutritionRow => ({
  normalizedName,
  displayName: name,
  caloriesKcal: values.caloriesKcal,
  proteinG: values.proteinG,
  carbsG: values.carbsG,
  fiberG: values.fiberG,
  fatG: values.fatG,
  sodiumMg: values.sodiumMg,
  sugarG: values.sugarG,
  provenance: 'ai-estimate',
  sourceRef: null,
  sourceDataset: null,
  sourceBrand: null,
  matchStatus,
  matchedName: null,
  lastCheckedAt: now.toISOString(),
});
