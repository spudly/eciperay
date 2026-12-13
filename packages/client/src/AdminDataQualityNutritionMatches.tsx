/**
 * Shared types for the #1051 nutrition matching-confirmation section of the
 * admin data-quality page (see AdminDataQualityNutritionMatchesSection):
 * ingredients whose stored nutrition values are unconfirmed AI estimates, each
 * with the USDA FoodData Central / Open Food Facts entries the lookup proposed
 * below the auto-accept threshold.
 */
export type AdminDataQualityNutritionCandidate = {
  candidateId: string;
  provenance: 'usda_fdc' | 'open_food_facts';
  /** FDC fdcId for USDA, product code for OFF. */
  sourceRef: string;
  sourceDataset: 'foundation' | 'sr_legacy' | 'branded' | null;
  sourceBrand: string | null;
  /** The source entry's own name. */
  matchedName: string;
  /** Name-match score in [0, 1]; always below the auto-accept threshold. */
  score: number;
  caloriesKcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fiberG: number | null;
  fatG: number | null;
  sodiumMg: number | null;
};

export type AdminDataQualityNutritionMatch = {
  nutritionId: string;
  ingredientName: string;
  /** Recipe/meal ingredient rows currently using this estimate. */
  usageCount: number;
  candidates: AdminDataQualityNutritionCandidate[];
};

export {
  AdminDataQualityNutritionMatchesSection,
  type AdminDataQualityNutritionMatchesSectionProps,
} from './AdminDataQualityNutritionMatchesSection.js';
