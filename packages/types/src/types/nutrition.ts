export type NutritionStatus = 'pending' | 'ready' | 'partial' | 'failed';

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
