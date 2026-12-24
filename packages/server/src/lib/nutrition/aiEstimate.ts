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
import {
  AiIngredientNutritionResponseSchema,
  AiIngredientPortionsResponseSchema,
  AiIngredientWeightResponseSchema,
  parseAiJson,
} from '../schemas.js';

import type {
  IngredientNutritionRow,
  NutritionPortion,
  Per100gValues,
} from './types.js';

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

const PORTION_PROMPT_TEMPLATE = (name: string) =>
  `Estimate the gram weight of common count portions of the ingredient "${name}" (for example one clove, one slice, one piece, or one whole item, whichever apply).
Return ONLY JSON: {"portions":[{"label":"1 clove","grams":n}],"disclaimer":"..."}`;

/** Injectable portion estimator shape, so cache tests never call the AI. */
export type AiIngredientPortionEstimator = (
  name: string,
) => Promise<NutritionPortion[]>;

/**
 * The #1279 AI portion fallback: when a matched source entry carries
 * no usable portion data, the AI tier estimates the count-to-grams
 * weights once and they are stored on the cache row like the AI
 * per-100g estimates, flagged via `portionsAreAiEstimate` so any
 * total built from them is flagged as AI-estimated.
 */
export const estimateIngredientPortionsFromAi: AiIngredientPortionEstimator =
  async (name: string) => {
    const response = await anthropic.messages.create({
      model: HAIKU,
      max_tokens: 512,
      messages: [{role: 'user', content: PORTION_PROMPT_TEMPLATE(name)}],
    });
    const content = response.content[0];
    /* c8 ignore next 3 -- Claude returns non-text blocks only on API errors */
    if (content?.type !== 'text') {
      throw new Error('Unexpected Claude response');
    }
    const parsed = parseAiJson(
      AiIngredientPortionsResponseSchema,
      content.text,
    );
    return parsed.portions.filter(
      portion => Number.isFinite(portion.grams) && portion.grams > 0,
    );
  };

const WEIGHT_PROMPT_TEMPLATE = (
  name: string,
  quantity: number,
  unit: string | null,
) =>
  `Estimate the total gram weight of ${quantity}${unit ? ` ${unit}` : ''} of the ingredient "${name}".
Return ONLY JSON: {"grams":n,"disclaimer":"..."}`;

/** Injectable weight estimator shape, so fallback tests never call the AI. */
export type AiIngredientWeightEstimator = (
  name: string,
  quantity: number,
  unit: string | null,
) => Promise<number>;

/**
 * The #1385 AI weight fallback: when every deterministic gram tier
 * misses (no source portion for the line's unit, no DB reference
 * weight, no serving/garnish default), the AI estimates the total
 * gram weight of the line's stated quantity ONCE. The caller stores
 * it on the cache row as a portion (grams per one unit), flagged as
 * an AI estimate, so later recipes reuse it instead of re-estimating.
 */
export const estimateIngredientWeightFromAi: AiIngredientWeightEstimator =
  async (name: string, quantity: number, unit: string | null) => {
    const response = await anthropic.messages.create({
      model: HAIKU,
      max_tokens: 512,
      messages: [
        {role: 'user', content: WEIGHT_PROMPT_TEMPLATE(name, quantity, unit)},
      ],
    });
    const content = response.content[0];
    /* c8 ignore next 3 -- Claude returns non-text blocks only on API errors */
    if (content?.type !== 'text') {
      throw new Error('Unexpected Claude response');
    }
    const parsed = parseAiJson(AiIngredientWeightResponseSchema, content.text);
    return parsed.grams;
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
  portions: [],
  portionsAreAiEstimate: false,
  lastCheckedAt: now.toISOString(),
});
