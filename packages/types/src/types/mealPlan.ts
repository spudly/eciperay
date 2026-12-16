import type {
  AggregatedNutrition,
  MealPlanNutrition,
} from './aggregatedNutrition.js';
import type {NutritionGoalProgress} from './nutritionGoals.js';
import type {RecipeNutritionSummary} from './nutrition.js';

export type MealPlanMealEntry = {
  type: 'meal';
  id: string;
  mealId: string;
  sortOrder: number;
  quantity: number;
  /**
   * The calendar day (`YYYY-MM-DD`) this entry belongs to (#539), or null when
   * the entry carries no day assignment — hosts then group it under the
   * fallback (plan order from the plan's `startsOn`).
   */
  day: string | null;
  title: string;
  memberCount: number;
  /** Recipe members only — see `Meal.recipeCount` (#498). */
  recipeCount: number;
  nutrition: AggregatedNutrition | null;
};

export type MealPlanRecipeEntry = {
  type: 'recipe';
  id: string;
  recipeId: string;
  sortOrder: number;
  quantity: number;
  /** The day this entry belongs to (#539); see MealPlanMealEntry.day. */
  day: string | null;
  /**
   * Servings of the recipe cooked for this plan entry (#363): the plan shopping
   * list scales from this number.
   */
  servingsToCook: number;
  /**
   * Servings of the recipe the plan's owner eats (#363): plan nutrition scales
   * from this number.
   */
  servingsToEat: number;
  title: string;
  imageUrl: string | null;
  recipeServings: number;
  accessLost: boolean;
  nutrition: AggregatedNutrition | null;
} & RecipeNutritionSummary;

export type MealPlanEntry = MealPlanMealEntry | MealPlanRecipeEntry;

export type MealPlan = {
  id: string;
  userId: string;
  title: string;
  notes: string | null;
  startsOn: string | null;
  endsOn: string | null;
  entryCount: number;
  nutrition: MealPlanNutrition | null;
  goalProgress: NutritionGoalProgress | null;
  createdAt: string;
  updatedAt: string;
};

export type MealPlanDetail = MealPlan & {entries: MealPlanEntry[]};

export type MealPlanMealEntryInput = {
  mealId: string;
  quantity?: number;
  /** Optional day (`YYYY-MM-DD`) for this entry (#539). */
  day?: string | null;
};

export type MealPlanRecipeEntryInput = {
  recipeId: string;
  /** Optional day (`YYYY-MM-DD`) for this entry (#539). */
  day?: string | null;
  /** Defaults to the recipe's own servings. */
  servingsToCook?: number;
  /** Defaults to servingsToCook (eat = cook). */
  servingsToEat?: number;
  /**
   * Legacy pre-#363 alias for servingsToCook, used only when servingsToCook is
   * absent.
   */
  servings?: number;
  quantity?: number;
};

export type MealPlanEntryInput =
  MealPlanMealEntryInput | MealPlanRecipeEntryInput;

export type MealPlanInput = {
  title: string;
  notes?: string | null;
  /**
   * Optimistic-concurrency token for PUT: the `updatedAt` of the plan as read.
   * When present and stale, the server rejects the write with 409; when absent,
   * the write is unconditional (the pre-#384 behavior).
   */
  expectedUpdatedAt?: string;
  startsOn?: string | null;
  endsOn?: string | null;
  entries: MealPlanEntryInput[];
};

export type ShoppingListSource = {
  mealId: string | null;
  mealTitle: string | null;
  /**
   * Null for a meal's direct ingredients (#362): they belong to the meal
   * itself, not to any recipe.
   */
  recipeId: string | null;
  recipeTitle: string | null;
  /**
   * Component provenance (#1063 tranche 2): when this line reached the
   * list by expanding a component reference, the component recipe's
   * title — so the UI can show "via Yogurt Ranch Dressing" while the
   * line itself still groups with the parent's own identical
   * ingredients. Null/absent for lines the recipe lists directly.
   */
  componentTitle?: string | null;
};

export type ShoppingListLine = {
  key: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  isOptional: boolean;
  sources: ShoppingListSource[];
};
