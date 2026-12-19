import {
  aggregatePlanNutrition,
  aggregateRecipePortionsNutrition,
  planDayCount,
  scalePortion,
} from './aggregateRecipePortionsNutrition.js';

const readyPortion = {
  servings: 2,
  recipeServings: 4,
  calories: 100,
  proteinG: 10,
  carbsG: 20,
  fatG: 5,
  fiberG: 2,
  sugarG: 1,
  sodiumMg: 100,
  preparedWeightG: 400,
  nutritionStatus: 'ready',
};

describe('aggregateRecipePortionsNutrition', () => {
  test('scales and sums ready portions', () => {
    // Macros are stored per serving: 2 servings × 100 cal / 10 g protein.
    // Prepared weight is stored whole-recipe: 2/4 of 400 g.
    const result = aggregateRecipePortionsNutrition([readyPortion]);
    expect(result.status).toBe('ready');
    expect(result.calories).toBe(200);
    expect(result.proteinG).toBe(20);
    expect(result.carbsG).toBe(40);
    expect(result.fatG).toBe(10);
    expect(result.fiberG).toBe(4);
    expect(result.sugarG).toBe(2);
    expect(result.sodiumMg).toBe(200);
    expect(result.preparedWeightG).toBe(200);
    expect(result.satietyScore).not.toBeNull();
  });

  test('rounds scaled totals to label precision (#1271)', () => {
    // A fractional portion re-multiplies the stored per-serving
    // values; the aggregate must not hand back raw floats.
    const result = aggregateRecipePortionsNutrition([
      {
        ...readyPortion,
        servings: 1.5,
        recipeServings: 3,
        calories: 35,
        proteinG: 8.6,
        carbsG: 0.1,
        fatG: 0.3,
        fiberG: 1.3,
        sugarG: 2.4,
        sodiumMg: 67,
        preparedWeightG: 301,
      },
    ]);
    expect(result.calories).toBe(53);
    expect(result.proteinG).toBe(12.9);
    expect(result.sodiumMg).toBe(101);
    expect(result.preparedWeightG).toBe(151);
  });

  test('a portion matching the recipe servings totals the whole recipe', () => {
    const result = aggregateRecipePortionsNutrition([
      {...readyPortion, servings: 4},
    ]);
    expect(result.calories).toBe(400);
    expect(result.carbsG).toBe(80);
    expect(result.preparedWeightG).toBe(400);
  });

  test('treats missing optional macros as zero when scaling', () => {
    const result = aggregateRecipePortionsNutrition([
      {...readyPortion, fiberG: null, sugarG: null, sodiumMg: null},
    ]);
    expect(result.fiberG).toBeNull();
    expect(result.sugarG).toBe(0);
    expect(result.sodiumMg).toBe(0);
  });

  test('treats null core macros as zero when scaling', () => {
    expect(
      scalePortion({
        servings: 2,
        recipeServings: 4,
        calories: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
        fiberG: null,
        sugarG: null,
        sodiumMg: null,
        preparedWeightG: null,
        nutritionStatus: 'ready',
      }),
    ).toEqual({
      containsAiEstimate: false,
      containsOffValues: false,
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      fiberG: null,
      fiberKnownG: 0,
      sugarG: 0,
      sodiumMg: 0,
      preparedWeightG: 0,
    });
  });

  test('propagates provenance flags from any contributing portion (#1051)', () => {
    const result = aggregateRecipePortionsNutrition([
      readyPortion,
      {...readyPortion, containsAiEstimate: true, containsOffValues: true},
    ]);
    expect(result.containsAiEstimate).toBe(true);
    expect(result.containsOffValues).toBe(true);
    const plain = aggregateRecipePortionsNutrition([readyPortion]);
    expect(plain.containsAiEstimate).toBe(false);
    expect(plain.containsOffValues).toBe(false);
  });

  test('a zero-servings portion with unknown fiber does not poison the aggregate fiber (#613 review)', () => {
    const result = aggregateRecipePortionsNutrition([
      {...readyPortion, servings: 0, fiberG: null},
      readyPortion,
    ]);
    // readyPortion carries 2 g fiber per serving × 2 servings.
    expect(result.fiberG).toBe(4);
  });

  test('scalePortion guards a zero recipeServings basis (#540)', () => {
    const scaled = scalePortion({...readyPortion, recipeServings: 0});
    expect(Number.isFinite(scaled.preparedWeightG)).toBe(true);
    expect(scaled.preparedWeightG).toBe(0);
    // Macros are per-serving and do not use the basis.
    expect(scaled.calories).toBe(200);
  });

  test('marks partial when some portions lack nutrition', () => {
    const result = aggregateRecipePortionsNutrition([
      readyPortion,
      {...readyPortion, nutritionStatus: 'pending', calories: null},
    ]);
    expect(result.status).toBe('partial');
  });
});

describe('aggregatePlanNutrition', () => {
  test('multiplies entry quantity and computes per-day', () => {
    const mealNutrition = aggregateRecipePortionsNutrition([readyPortion]);
    const result = aggregatePlanNutrition(
      [{kind: 'aggregated', nutrition: mealNutrition, quantity: 2}],
      2,
    );
    expect(result.calories).toBe(400);
    expect(result.perDay?.calories).toBe(200);
  });
});

describe('planDayCount', () => {
  test('counts inclusive days', () => {
    expect(planDayCount('2026-01-01', '2026-01-03')).toBe(3);
  });

  test('returns null without both dates', () => {
    expect(planDayCount('2026-01-01', null)).toBeNull();
  });

  test('returns null for invalid ranges', () => {
    expect(planDayCount('2026-01-07', '2026-01-01')).toBeNull();
    expect(planDayCount('not-a-date', '2026-01-01')).toBeNull();
  });
});

describe('aggregateRecipePortionsNutrition satiety', () => {
  test('omits satiety when prepared weight is zero', () => {
    const result = aggregateRecipePortionsNutrition([
      {...readyPortion, preparedWeightG: 0},
    ]);
    expect(result.satietyScore).toBeNull();
  });

  test('omits satiety instead of throwing when a ready portion has zero calories', () => {
    // A ready portion only requires calories to be a number, so a
    // zero-calorie recipe with a positive prepared weight reached
    // calculateSatiety, which throws for non-positive calories — 500ing
    // every meal / meal-plan load that aggregates the recipe (#358/#360
    // paths: plan detail, plan list, and the load after a plan save).
    const result = aggregateRecipePortionsNutrition([
      {...readyPortion, calories: 0},
    ]);
    expect(result.status).toBe('ready');
    expect(result.calories).toBe(0);
    expect(result.satietyScore).toBeNull();
  });
});

describe('aggregatePlanNutrition aggregated entries (#1285 tranche 7)', () => {
  test('defaults provenance flags and known fiber when an aggregated entry omits them', () => {
    const base = aggregateRecipePortionsNutrition([readyPortion]);
    const nutrition = {
      ...base,
      containsAiEstimate: undefined,
      containsOffValues: undefined,
      fiberG: null,
    } as unknown as typeof base;
    const result = aggregatePlanNutrition(
      [{kind: 'aggregated', nutrition, quantity: 2}],
      1,
    );
    expect(result.status).toBe('ready');
    expect(result.containsAiEstimate).toBe(false);
    expect(result.containsOffValues).toBe(false);
    expect(result.calories).toBe(400);
  });
});

describe('aggregateRecipePortionsNutrition partial portions (#1285 tranche 8)', () => {
  test('a contributing partial portion makes the aggregate partial', () => {
    const result = aggregateRecipePortionsNutrition([
      {...readyPortion, nutritionStatus: 'partial'},
    ]);
    expect(result.status).toBe('partial');
    expect(result.calories).toBe(200);
  });
});
