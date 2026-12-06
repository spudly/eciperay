import type {MealPlanEditRecipeOption} from './mealPlanFormHelpers.js';

const nextServingsForRecipeEntry = (
  key: string,
  servingsByRecipeId: Record<string, number>,
  recipes: MealPlanEditRecipeOption[],
): Record<string, number> => {
  if (!key.startsWith('recipe:')) {
    return servingsByRecipeId;
  }
  const recipeId = key.slice('recipe:'.length);
  const recipe = recipes.find(item => item.id === recipeId);
  if (!recipe) {
    return servingsByRecipeId;
  }
  return {
    ...servingsByRecipeId,
    [recipeId]: servingsByRecipeId[recipeId] ?? recipe.servings,
  };
};

/**
 * The eat twin of nextServingsForRecipeEntry (#363): when a recipe entry is
 * first added, servings-to-eat defaults to servings-to-cook (the recipe's own
 * servings, or the cook value already recorded).
 */
const nextServingsToEatForRecipeEntry = (
  key: string,
  servingsToEatByRecipeId: Record<string, number>,
  servingsByRecipeId: Record<string, number>,
  recipes: MealPlanEditRecipeOption[],
): Record<string, number> => {
  if (!key.startsWith('recipe:')) {
    return servingsToEatByRecipeId;
  }
  const recipeId = key.slice('recipe:'.length);
  const recipe = recipes.find(item => item.id === recipeId);
  const value =
    servingsToEatByRecipeId[recipeId] ??
    servingsByRecipeId[recipeId] ??
    /* c8 ignore next -- the caller passes the cook map already filled for a known recipe, so this fallback only ever short-circuits on an unknown recipe */
    recipe?.servings;
  if (value === undefined) {
    return servingsToEatByRecipeId;
  }
  return {...servingsToEatByRecipeId, [recipeId]: value};
};

type MealPlanEntryToggleArgs = {
  key: string;
  previous: string[];
  quantityByKey: Record<string, number>;
  servingsByRecipeId: Record<string, number>;
  servingsToEatByRecipeId?: Record<string, number>;
  recipes: MealPlanEditRecipeOption[];
};

type MealPlanEntryToggleResult = {
  selectedKeys: string[];
  quantityByKey: Record<string, number>;
  servingsByRecipeId: Record<string, number>;
  servingsToEatByRecipeId: Record<string, number>;
};

const addedEntryToggleResult = (
  args: MealPlanEntryToggleArgs,
  servingsToEatByRecipeId: Record<string, number>,
): MealPlanEntryToggleResult => {
  const {key, previous, quantityByKey, servingsByRecipeId, recipes} = args;
  const nextCook = nextServingsForRecipeEntry(key, servingsByRecipeId, recipes);
  return {
    selectedKeys: [...previous, key],
    quantityByKey: {...quantityByKey, [key]: quantityByKey[key] ?? 1},
    servingsByRecipeId: nextCook,
    servingsToEatByRecipeId: nextServingsToEatForRecipeEntry(
      key,
      servingsToEatByRecipeId,
      nextCook,
      recipes,
    ),
  };
};

export const mealPlanEntryToggleResult = (
  args: MealPlanEntryToggleArgs,
): MealPlanEntryToggleResult => {
  const {
    key,
    previous,
    quantityByKey,
    servingsByRecipeId,
    servingsToEatByRecipeId = {},
  } = args;
  if (previous.includes(key)) {
    return {
      selectedKeys: previous.filter(item => item !== key),
      quantityByKey,
      servingsByRecipeId,
      servingsToEatByRecipeId,
    };
  }
  return addedEntryToggleResult(args, servingsToEatByRecipeId);
};
