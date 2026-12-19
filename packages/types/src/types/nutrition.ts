export type NutritionStatus = 'pending' | 'ready' | 'partial' | 'failed';

/**
 * One ingredient's contribution to a recipe's nutrition (#1275), on the
 * same per-serving basis as NutritionInfo. `counted` is false when the
 * ingredient could not be counted in the totals (no nutrition source
 * match, no gram conversion, or missing core values) — the detail row
 * renders no nutrition suffix for it (Stephen's ruling, 2026-12-17:
 * no "not counted" text) and it is never shown as 0. When counted but
 * fiber is unknown, `netCarbsG` is null: net carbs are unknown, not
 * equal to total carbs.
 */
export type IngredientNutrition = {
  ingredientId: string;
  counted: boolean;
  /** Per-serving calories; null when not counted. */
  calories: number | null;
  /** Per-serving net carbs (carbs − fiber); null when not counted or fiber unknown. */
  netCarbsG: number | null;
};

/** Per-serving nutrition stored on a recipe version, plus whole-recipe weight. */
export type NutritionInfo = {
  servings: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
  /** Cooked/edible weight of the whole finished recipe, in grams. */
  preparedWeightG: number;
  disclaimer: string;
  satietyScore: number;
  status: NutritionStatus;
  /** True when any contributing ingredient's values are an AI estimate (#1051). */
  containsAiEstimate?: boolean;
  /** True when any contributing ingredient's values came from Open Food Facts (#1051). */
  containsOffValues?: boolean;
  /**
   * Per-ingredient contributions (#1275), present on nutrition reads
   * that computed them (the ai/nutrition endpoint). Keyed by the
   * ingredient row id on the recipe version the totals describe.
   */
  perIngredient?: IngredientNutrition[];
};

/** Nutrition fields projected onto list/detail recipe payloads. */
export type RecipeNutritionSummary = {
  satietyScore: number | null;
  nutritionStatus: NutritionStatus | null;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  /** Present on server-built summaries; net carbs = carbsG − fiberG (#613). */
  fiberG?: number | null;
  /** Present on server-built summaries (#1051 provenance flags). */
  containsAiEstimate?: boolean;
  containsOffValues?: boolean;
};
