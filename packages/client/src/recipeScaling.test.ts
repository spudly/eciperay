import {
  formatScaleMultiplierLabel,
  formatScaledIngredientLine,
  isActiveScaleMultiplier,
  resolveRecipeServings,
  scaleFactorFromServings,
  servingsForMultiplier,
  sortIngredientsByInstructionUse,
  sortIngredientsByOrder,
} from './recipeScaling.js';

describe('servingsForMultiplier', () => {
  test('scales servings and enforces a minimum of one', () => {
    expect(servingsForMultiplier(4, 2)).toBe(8);
    expect(servingsForMultiplier(4, 0.5)).toBe(2);
    expect(servingsForMultiplier(1, 0.5)).toBe(1);
  });
});

describe('scale multiplier labels', () => {
  test('formats multiplier buttons', () => {
    expect(formatScaleMultiplierLabel(0.5)).toBe('½×');
    expect(formatScaleMultiplierLabel(2)).toBe('2×');
  });

  test('detects the active multiplier', () => {
    expect(isActiveScaleMultiplier(4, 8, 2)).toBe(true);
    expect(isActiveScaleMultiplier(4, 5, 2)).toBe(false);
    expect(isActiveScaleMultiplier(1, 1, 1)).toBe(true);
    expect(isActiveScaleMultiplier(1, 1, 0.5)).toBe(false);
  });
});

describe('scaleFactorFromServings', () => {
  test('returns the ratio of servings to base servings', () => {
    expect(scaleFactorFromServings(4, 8)).toBe(2);
    expect(scaleFactorFromServings(4, 2)).toBe(0.5);
  });
});

describe('resolveRecipeServings', () => {
  test('uses the override when valid and falls back otherwise', () => {
    expect(resolveRecipeServings('8', 4)).toBe(8);
    expect(resolveRecipeServings(6, 4)).toBe(6);
    expect(resolveRecipeServings('bad', 4)).toBe(4);
    expect(resolveRecipeServings(undefined, 4)).toBe(4);
    expect(resolveRecipeServings(null, 4)).toBe(4);
    expect(resolveRecipeServings('0', 4)).toBe(4);
    expect(resolveRecipeServings(0.5, 4)).toBe(4);
  });
});

describe('formatScaledIngredientLine', () => {
  test('formats scaled ingredient quantities', () => {
    expect(
      formatScaledIngredientLine({name: 'Flour', quantity: 2, unit: 'cups'}, 2),
    ).toBe('4 cups Flour');
  });

  test('returns the ingredient name when quantity cannot be scaled', () => {
    expect(
      formatScaledIngredientLine({name: 'Salt', quantity: null, unit: null}, 2),
    ).toBe('Salt');
  });
});

describe('sortIngredientsByOrder', () => {
  test('sorts ingredients by sort order', () => {
    expect(
      sortIngredientsByOrder([
        {sortOrder: 2, name: 'Salt'},
        {sortOrder: 0, name: 'Flour'},
      ]).map(ingredient => ingredient.name),
    ).toEqual(['Flour', 'Salt']);
  });
});

describe('sortIngredientsByInstructionUse', () => {
  const ing = (id: string, sortOrder: number) => ({id, sortOrder});
  const step = (stepNumber: number, ingredientReferences: string[]) => ({
    stepNumber,
    ingredientReferences,
  });

  test('orders by first-use step, keeping sortOrder within a step', () => {
    const ingredients = [ing('flour', 0), ing('sugar', 1), ing('salt', 2)];
    const instructions = [
      step(2, ['flour']),
      step(1, ['salt', 'sugar']),
    ];
    expect(
      sortIngredientsByInstructionUse(ingredients, instructions).map(
        i => i.id,
      ),
    ).toEqual(['sugar', 'salt', 'flour']);
  });

  test('unreferenced ingredients keep their sortOrder position after referenced ones', () => {
    const ingredients = [ing('flour', 0), ing('sugar', 1), ing('salt', 2)];
    expect(
      sortIngredientsByInstructionUse(ingredients, [step(1, ['salt'])]).map(
        i => i.id,
      ),
    ).toEqual(['salt', 'flour', 'sugar']);
  });

  test('no links at all keeps the plain sortOrder list', () => {
    const ingredients = [ing('sugar', 1), ing('flour', 0)];
    expect(
      sortIngredientsByInstructionUse(ingredients, [step(1, [])]).map(
        i => i.id,
      ),
    ).toEqual(['flour', 'sugar']);
  });

  test('steps whose payload omits ingredientReferences are tolerated', () => {
    const ingredients = [ing('sugar', 1), ing('flour', 0)];
    const legacyStep = {stepNumber: 1} as unknown as ReturnType<typeof step>;
    expect(
      sortIngredientsByInstructionUse(ingredients, [legacyStep]).map(
        i => i.id,
      ),
    ).toEqual(['flour', 'sugar']);
  });

  test('grouped lists keep canonical order so headings pin their groups (#896)', () => {
    const ingredients = [
      {...ing('flour', 0)},
      {
        id: 'group-1',
        sortOrder: 1,
        kind: 'heading' as const,
        name: 'For the sauce',
        quantity: null,
        unit: null,
        notes: null,
        isOptional: false,
        recipeVersionId: 'v-1',
      },
      {...ing('salt', 2)},
    ];
    // Without the heading guard, first-use order would pull salt (used
    // in step 1) ahead of the heading that groups it.
    expect(
      sortIngredientsByInstructionUse(ingredients, [
        step(1, ['salt']),
        step(2, ['flour']),
      ]).map(i => i.id),
    ).toEqual(['flour', 'group-1', 'salt']);
  });

  test('heading instruction rows are skipped when scanning first use (#896)', () => {
    const ingredients = [ing('flour', 0), ing('sugar', 1), ing('salt', 2)];
    const headingStep = {
      stepNumber: 1,
      kind: 'heading' as const,
      ingredientReferences: ['flour'],
    };
    expect(
      sortIngredientsByInstructionUse(ingredients, [
        headingStep,
        step(2, ['salt']),
      ]).map(i => i.id),
    ).toEqual(['salt', 'flour', 'sugar']);
  });

  test('references naming no ingredient are ignored', () => {
    const ingredients = [ing('flour', 0), ing('sugar', 1)];
    expect(
      sortIngredientsByInstructionUse(ingredients, [
        step(1, ['missing', 'sugar']),
      ]).map(i => i.id),
    ).toEqual(['sugar', 'flour']);
  });
});
