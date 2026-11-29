import {z} from 'zod';

import {
  AiStepTimingResponseSchema,
  MealInputSchema,
  MealPlanInputSchema,
  NutritionGoalsSchema,
} from './mealSchemas.js';

const recipeId = '00000000-0000-4000-8000-000000000001';

describe('mealSchemas', () => {
  test('MealInputSchema accepts valid input', () => {
    expect(
      MealInputSchema.parse({
        title: 'Dinner',
        notes: 'notes',
        recipes: [{recipeId, servingsToCook: 2, servingsToEat: 1}],
      }),
    ).toMatchObject({title: 'Dinner'});
  });

  test('MealInputSchema keeps a legacy `servings` value instead of stripping it (#363)', () => {
    // Pre-#363 clients send `servings`; Zod strips unknown keys by
    // default, which would silently lose the value — the schemas accept
    // it as the servingsToCook fallback and the save layer consumes it.
    const parsed = MealInputSchema.parse({
      title: 'Dinner',
      recipes: [{recipeId, servings: 3}],
      ingredients: [{name: 'Rice', servings: 2}],
    });
    expect(parsed.recipes[0]).toEqual({recipeId, servings: 3});
    expect(parsed.ingredients?.[0]).toEqual({name: 'Rice', servings: 2});
    const plan = MealPlanInputSchema.parse({
      title: 'Week',
      entries: [{recipeId, servings: 5}],
    });
    expect(plan.entries[0]).toEqual({recipeId, servings: 5});
  });

  test('MealPlanInputSchema accepts an entry day and rejects impossible dates (#539)', () => {
    const plan = MealPlanInputSchema.parse({
      title: 'Week',
      entries: [{recipeId, servings: 5, day: '2026-11-17'}],
    });
    expect(plan.entries[0]).toEqual({recipeId, servings: 5, day: '2026-11-17'});
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        entries: [{mealId: recipeId, day: '2026-02-31'}],
      }),
    ).toThrow(z.ZodError);
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        entries: [{recipeId, day: 'Nov 17'}],
      }),
    ).toThrow(z.ZodError);
  });

  test('MealInputSchema rejects empty title', () => {
    expect(() =>
      MealInputSchema.parse({title: '', recipes: [{recipeId}]}),
    ).toThrow(z.ZodError);
  });

  test('MealInputSchema accepts a direct-only meal (#362)', () => {
    const parsed = MealInputSchema.parse({
      title: 'Snack',
      ingredients: [
        {
          name: 'Rice',
          quantity: 2,
          unit: 'cups',
          servingsToCook: 2,
          servingsToEat: 1,
        },
      ],
    });
    expect(parsed.recipes).toEqual([]);
    expect(parsed.ingredients).toEqual([
      {
        name: 'Rice',
        quantity: 2,
        unit: 'cups',
        servingsToCook: 2,
        servingsToEat: 1,
      },
    ]);
  });

  test('MealInputSchema accepts a mixed meal (#362)', () => {
    const parsed = MealInputSchema.parse({
      title: 'Dinner',
      recipes: [{recipeId}],
      ingredients: [{name: 'Protein shake'}],
    });
    expect(parsed.recipes).toHaveLength(1);
    expect(parsed.ingredients).toHaveLength(1);
  });

  test('MealInputSchema rejects a meal with no members of either kind (#362)', () => {
    expect(() =>
      MealInputSchema.parse({title: 'Empty', recipes: [], ingredients: []}),
    ).toThrow(z.ZodError);
  });

  test('MealInputSchema keeps omitted ingredients distinct from an explicit empty list (#432)', () => {
    // A PUT that omits `ingredients` (e.g. the MCP read-merge-PUT) must
    // not be read as "clear all direct ingredients": the omission stays
    // visible in the parsed value so replaceMeal can preserve the
    // stored rows, and the at-least-one-member rule defers to the save
    // layer, which validates it against those stored rows.
    const omitted = MealInputSchema.parse({
      title: 'Dinner',
      recipes: [{recipeId}],
    });
    expect(omitted.ingredients).toBeUndefined();
    const explicit = MealInputSchema.parse({
      title: 'Dinner',
      recipes: [{recipeId}],
      ingredients: [],
    });
    expect(explicit.ingredients).toEqual([]);
    // With no recipes either, an omitted list still parses — the save
    // layer rejects it unless stored ingredients remain.
    expect(MealInputSchema.parse({title: 'Empty'}).ingredients).toBeUndefined();
  });

  test('MealInputSchema caps direct ingredients at 50 (#432)', () => {
    const fifty = Array.from({length: 50}, (_, i) => ({
      name: `Item ${String(i)}`,
    }));
    expect(
      MealInputSchema.parse({title: 'Big', ingredients: fifty}).ingredients,
    ).toHaveLength(50);
    expect(() =>
      MealInputSchema.parse({
        title: 'Huge',
        ingredients: [...fifty, {name: 'One too many'}],
      }),
    ).toThrow(z.ZodError);
  });

  test('MealInputSchema rejects invalid direct ingredients (#362)', () => {
    expect(() =>
      MealInputSchema.parse({title: 'X', ingredients: [{name: ''}]}),
    ).toThrow(z.ZodError);
    expect(() =>
      MealInputSchema.parse({
        title: 'X',
        ingredients: [{name: 'Rice', quantity: 0}],
      }),
    ).toThrow(z.ZodError);
    expect(() =>
      MealInputSchema.parse({
        title: 'X',
        // Cook 0 (#540) and eat 0 (#541) are both valid now; a
        // negative cook count is still rejected.
        ingredients: [{name: 'Rice', servingsToCook: -1}],
      }),
    ).toThrow(z.ZodError);
    // Clients never send nutrition for a direct entry — it is estimated
    // server-side — but unknown keys are stripped, not stored.
    const parsed = MealInputSchema.parse({
      title: 'X',
      ingredients: [{name: 'Rice', calories: 999}],
    } as unknown as Parameters<typeof MealInputSchema.parse>[0]);
    expect(parsed.ingredients?.[0]).toEqual({name: 'Rice'});
  });

  test('servingsToEat may be 0 or fractional (#541); servingsToCook may not', () => {
    for (const servingsToEat of [0, 0.5, 1.5]) {
      const meal = MealInputSchema.parse({
        title: 'Dinner',
        recipes: [{recipeId, servingsToCook: 2, servingsToEat}],
        ingredients: [{name: 'Rice', servingsToCook: 2, servingsToEat}],
      });
      expect(meal.recipes[0]?.servingsToEat).toBe(servingsToEat);
      expect(meal.ingredients?.[0]?.servingsToEat).toBe(servingsToEat);
      const plan = MealPlanInputSchema.parse({
        title: 'Week',
        entries: [{recipeId, servingsToCook: 2, servingsToEat}],
      });
      expect(plan.entries[0]).toMatchObject({servingsToEat});
    }
    // Omitted servingsToEat stays omitted (defaults unchanged).
    const omitted = MealInputSchema.parse({
      title: 'Dinner',
      recipes: [{recipeId, servingsToCook: 2}],
    });
    expect(omitted.recipes[0]?.servingsToEat).toBeUndefined();
    for (const servingsToEat of [-0.5, -1]) {
      expect(() =>
        MealInputSchema.parse({
          title: 'X',
          recipes: [{recipeId, servingsToEat}],
        }),
      ).toThrow(z.ZodError);
      expect(() =>
        MealInputSchema.parse({
          title: 'X',
          ingredients: [{name: 'Rice', servingsToEat}],
        }),
      ).toThrow(z.ZodError);
      expect(() =>
        MealPlanInputSchema.parse({
          title: 'Week',
          entries: [{recipeId, servingsToEat}],
        }),
      ).toThrow(z.ZodError);
    }
  });

  test('servingsToCook may be 0 (leftovers, #540); negative cook counts may not', () => {
    const meal = MealInputSchema.parse({
      title: 'Leftovers',
      recipes: [{recipeId, servingsToCook: 0, servingsToEat: 2}],
      ingredients: [{name: 'Rice', servingsToCook: 0, servingsToEat: 1}],
    });
    expect(meal.recipes[0]?.servingsToCook).toBe(0);
    const plan = MealPlanInputSchema.parse({
      title: 'Week',
      entries: [{recipeId, servingsToCook: 0, servingsToEat: 2}],
    });
    expect(plan.entries[0]).toMatchObject({servingsToCook: 0});
    expect(() =>
      MealInputSchema.parse({
        title: 'X',
        recipes: [{recipeId, servingsToCook: -1}],
      }),
    ).toThrow(z.ZodError);
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        entries: [{recipeId, servingsToCook: -1}],
      }),
    ).toThrow(z.ZodError);
  });

  test('MealPlanInputSchema accepts valid plan', () => {
    expect(
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '2026-01-01',
        endsOn: '2026-01-07',
        entries: [
          {mealId: recipeId},
          {recipeId, servingsToCook: 2, servingsToEat: 1},
        ],
      }),
    ).toMatchObject({title: 'Week'});
  });

  test('MealPlanInputSchema accepts an empty plan (#646 tranche 1)', () => {
    expect(
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '2026-01-01',
        endsOn: '2026-01-07',
        entries: [],
      }),
    ).toMatchObject({title: 'Week', entries: []});
  });

  test('MealPlanInputSchema rejects bad dates', () => {
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '01/01/2026',
        entries: [{mealId: recipeId}],
      }),
    ).toThrow(z.ZodError);
  });

  test('MealPlanInputSchema rejects impossible calendar dates', () => {
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '2026-02-31',
        entries: [{mealId: recipeId}],
      }),
    ).toThrow(z.ZodError);
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        endsOn: '2026-04-31',
        entries: [{mealId: recipeId}],
      }),
    ).toThrow(z.ZodError);
  });

  test('MealPlanInputSchema rejects year zero, which Postgres has no date for', () => {
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '0000-01-01',
        entries: [{mealId: recipeId}],
      }),
    ).toThrow(z.ZodError);
  });

  test('MealPlanInputSchema rejects Feb 29 in a non-leap year', () => {
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '2026-02-29',
        entries: [{mealId: recipeId}],
      }),
    ).toThrow(z.ZodError);
  });

  test('MealPlanInputSchema accepts a leap day', () => {
    expect(
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '2028-02-29',
        endsOn: '2028-03-01',
        entries: [{mealId: recipeId}],
      }),
    ).toMatchObject({startsOn: '2028-02-29'});
  });

  test('MealPlanInputSchema applies the century leap-year rules to Feb 29', () => {
    // Divisible by 100 but not by 400: not a leap year.
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '1900-02-29',
        entries: [{mealId: recipeId}],
      }),
    ).toThrow(z.ZodError);
    // Divisible by 400: a leap year.
    expect(
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '2000-02-29',
        endsOn: '2000-03-01',
        entries: [{mealId: recipeId}],
      }),
    ).toMatchObject({startsOn: '2000-02-29'});
  });

  test('MealPlanInputSchema rejects endsOn before startsOn', () => {
    expect(() =>
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '2026-01-07',
        endsOn: '2026-01-01',
        entries: [{mealId: recipeId}],
      }),
    ).toThrow(z.ZodError);
  });

  test('MealPlanInputSchema accepts a same-day range', () => {
    expect(
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: '2026-01-01',
        endsOn: '2026-01-01',
        entries: [{mealId: recipeId}],
      }),
    ).toMatchObject({endsOn: '2026-01-01'});
  });

  test('MealPlanInputSchema accepts null and absent dates', () => {
    expect(
      MealPlanInputSchema.parse({
        title: 'Week',
        startsOn: null,
        endsOn: null,
        entries: [{mealId: recipeId}],
      }),
    ).toMatchObject({startsOn: null, endsOn: null});
    expect(
      MealPlanInputSchema.parse({title: 'Week', entries: [{mealId: recipeId}]}),
    ).toMatchObject({title: 'Week'});
  });

  test('NutritionGoalsSchema accepts nullable ranges', () => {
    expect(
      NutritionGoalsSchema.parse({
        caloriesMin: 1800,
        caloriesMax: 2200,
        proteinGMin: null,
        proteinGMax: null,
        carbsGMin: null,
        carbsGMax: null,
        fatGMin: null,
        fatGMax: null,
        satietyScoreMin: 50,
        satietyScoreMax: null,
      }),
    ).toEqual({
      caloriesMin: 1800,
      caloriesMax: 2200,
      proteinGMin: null,
      proteinGMax: null,
      carbsGMin: null,
      carbsGMax: null,
      fatGMin: null,
      fatGMax: null,
      satietyScoreMin: 50,
      satietyScoreMax: null,
    });
  });

  test('NutritionGoalsSchema accepts partial bounds and equal bounds', () => {
    const base = {
      caloriesMin: null,
      caloriesMax: null,
      proteinGMin: null,
      proteinGMax: null,
      carbsGMin: null,
      carbsGMax: null,
      fatGMin: null,
      fatGMax: null,
      satietyScoreMin: null,
      satietyScoreMax: null,
    };
    expect(
      NutritionGoalsSchema.parse({...base, proteinGMin: 110}),
    ).toMatchObject({proteinGMin: 110});
    expect(NutritionGoalsSchema.parse({...base, fatGMax: 80})).toMatchObject({
      fatGMax: 80,
    });
    expect(
      NutritionGoalsSchema.parse({
        ...base,
        caloriesMin: 2000,
        caloriesMax: 2000,
      }),
    ).toMatchObject({caloriesMin: 2000, caloriesMax: 2000});
  });

  test('NutritionGoalsSchema rejects min greater than max per field', () => {
    const base = {
      caloriesMin: null,
      caloriesMax: null,
      proteinGMin: null,
      proteinGMax: null,
      carbsGMin: null,
      carbsGMax: null,
      fatGMin: null,
      fatGMax: null,
      satietyScoreMin: null,
      satietyScoreMax: null,
    };
    const inverted: Partial<Record<string, Record<string, number>>> = {
      calories: {caloriesMin: 2200, caloriesMax: 1800},
      proteinG: {proteinGMin: 150, proteinGMax: 100},
      carbsG: {carbsGMin: 300, carbsGMax: 200},
      fatG: {fatGMin: 90, fatGMax: 60},
      satietyScore: {satietyScoreMin: 80, satietyScoreMax: 50},
    };
    for (const patch of Object.values(inverted)) {
      expect(() => NutritionGoalsSchema.parse({...base, ...patch})).toThrow(
        z.ZodError,
      );
    }
  });

  test('NutritionGoalsSchema rejects out-of-range bounds', () => {
    const base = {
      caloriesMin: null,
      caloriesMax: null,
      proteinGMin: null,
      proteinGMax: null,
      carbsGMin: null,
      carbsGMax: null,
      fatGMin: null,
      fatGMax: null,
      satietyScoreMin: null,
      satietyScoreMax: null,
    };
    expect(() =>
      NutritionGoalsSchema.parse({...base, caloriesMin: -1}),
    ).toThrow(z.ZodError);
    expect(() =>
      NutritionGoalsSchema.parse({...base, satietyScoreMax: 101}),
    ).toThrow(z.ZodError);
    expect(() =>
      NutritionGoalsSchema.parse({...base, satietyScoreMin: 50.5}),
    ).toThrow(z.ZodError);
  });

  test('AiStepTimingResponseSchema validates timing array', () => {
    expect(
      AiStepTimingResponseSchema.parse([
        {stepNumber: 1, durationMin: 5},
        {stepNumber: 2, durationMin: 0},
      ]),
    ).toHaveLength(2);
  });
});
