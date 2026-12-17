/**
 * Shared shapes for the #1051 per-ingredient nutrition lookup chain
 * (USDA FoodData Central -> Open Food Facts -> AI estimate). The values
 * and provenance here map 1:1 onto the `ingredient_nutrition` cache
 * table from migration 039 (tranche 1): per-100g values, a provenance
 * tier, and the source reference (FDC fdcId / OFF code) that makes
 * every stored number traceable.
 */

export type Per100gValues = {
  caloriesKcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  /** Nullable: OFF sometimes lacks fiber; null fiber omits net carbs (#613). */
  fiberG: number | null;
  fatG: number | null;
  sodiumMg: number | null;
  /** Nullable: stored when the source provides it, never required. */
  sugarG: number | null;
};

export type UsdaDataset = 'foundation' | 'sr_legacy' | 'branded';

export type IngredientNutritionProvenance =
  | 'usda_fdc'
  | 'open_food_facts'
  | 'ai-estimate';

/**
 * One count portion from a source entry (#1279): `label` is the
 * source's own portion description ("1 slice", "clove, large",
 * "1 slice (28 g)"), `grams` is the gram weight of ONE such portion
 * as the source states it (USDA gramWeight for amount 1, OFF serving
 * size). Label normalization happens at conversion time.
 */
export type NutritionPortion = {
  label: string;
  grams: number;
};

/** One source entry, mapped from a raw USDA or OFF payload. */
export type NutritionCandidate = {
  provenance: Exclude<IngredientNutritionProvenance, 'ai-estimate'>;
  /** FDC fdcId for USDA, product code for OFF. Stored as `source_ref`. */
  sourceRef: string;
  /** USDA dataset; null for OFF. Stored as `source_dataset`. */
  sourceDataset: UsdaDataset | null;
  /** Brand for branded USDA entries and OFF products; else null. */
  sourceBrand: string | null;
  /** The source entry's own name (the FDC description / OFF product name). */
  matchedName: string;
  values: Per100gValues;
  /** Count portions the source entry itself defines (#1279). */
  portions?: NutritionPortion[];
  /** Name-match score in [0, 1], assigned by the lookup's ranking. */
  score: number;
};

/** A row ready to insert into `ingredient_nutrition` (migration 039). */
export type IngredientNutritionRow = {
  normalizedName: string;
  displayName: string;
  caloriesKcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fiberG: number | null;
  fatG: number | null;
  sodiumMg: number | null;
  sugarG: number | null;
  provenance: IngredientNutritionProvenance;
  /** FDC fdcId / OFF code; null for AI estimates (no source entry). */
  sourceRef: string | null;
  sourceDataset: UsdaDataset | null;
  sourceBrand: string | null;
  matchStatus: 'auto' | 'confirmed' | 'unconfirmed';
  /** The source entry's name; null for AI estimates. */
  matchedName: string | null;
  /** Source portions stored with the row (#1279, migration 044). */
  portions?: NutritionPortion[];
  /**
   * True when `portions` came from the AI portion fallback rather
   * than the matched source entry — a calculation that used one of
   * these portions flags its total as AI-estimated (#1279 tier 4).
   */
  portionsAreAiEstimate?: boolean;
  lastCheckedAt: string;
};

export type FetchFn = typeof fetch;
