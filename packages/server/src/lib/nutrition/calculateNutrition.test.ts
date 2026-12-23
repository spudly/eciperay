import {
  buildNutritionDisclaimer,
  buildPartialNutritionDisclaimer,
  sumIngredientNutrition,
  type IngredientNutritionContribution,
} from './calculateNutrition.js';
import type {Per100gValues} from './types.js';
import type {ReferenceWeights} from './referenceWeights.js';
import {unitToGrams} from './unitToGrams.js';

const values = (overrides: Partial<Per100gValues> = {}): Per100gValues => ({
  caloriesKcal: 100,
  proteinG: 10,
  carbsG: 20,
  fiberG: 2,
  fatG: 5,
  sodiumMg: 50,
  sugarG: 3,
  ...overrides,
});

const contribution = (
  overrides: Partial<IngredientNutritionContribution> = {},
): IngredientNutritionContribution => ({
  values: values(),
  grams: 200,
  provenance: 'usda_fdc',
  ...overrides,
});

describe('sumIngredientNutrition', () => {
  test('sums per-100g values scaled by grams, deterministically', () => {
    const result = sumIngredientNutrition([
      contribution(),
      contribution({
        values: values({caloriesKcal: 50, proteinG: 0, carbsG: 10, fatG: 0}),
        grams: 100,
        provenance: 'open_food_facts',
      }),
    ]);
    expect(result.calories).toBe(250);
    expect(result.proteinG).toBe(20);
    expect(result.carbsG).toBe(50);
    expect(result.preparedWeightG).toBe(300);
    expect(result.contributingCount).toBe(2);
    expect(result.skippedCount).toBe(0);
    expect(result.hasOff).toBe(true);
    expect(result.hasAiEstimate).toBe(false);
  });

  test('flags AI estimates and keeps unknown fiber/sugar/sodium unknown', () => {
    const result = sumIngredientNutrition([
      contribution({
        values: values({fiberG: null, sugarG: null, sodiumMg: null}),
        provenance: 'ai-estimate',
      }),
    ]);
    expect(result.hasAiEstimate).toBe(true);
    expect(result.fiberG).toBeNull();
    expect(result.fiberKnownG).toBe(0);
    expect(result.sugarG).toBeNull();
    expect(result.sodiumMg).toBeNull();
  });

  test('skips unconvertible or incomplete ingredients instead of inventing values', () => {
    const result = sumIngredientNutrition([
      contribution({grams: null}),
      contribution({values: values({caloriesKcal: null})}),
      contribution(),
    ]);
    expect(result.contributingCount).toBe(1);
    expect(result.skippedCount).toBe(2);
    expect(result.calories).toBe(200);
  });
});

describe('buildNutritionDisclaimer', () => {
  test('names only the tiers that contributed', () => {
    expect(buildNutritionDisclaimer(false, false)).toContain(
      'USDA FoodData Central',
    );
    expect(buildNutritionDisclaimer(false, false)).not.toContain(
      'Open Food Facts',
    );
    expect(buildNutritionDisclaimer(true, true)).toContain('AI estimates');
    expect(buildNutritionDisclaimer(true, true)).toContain(
      'Open Food Facts',
    );
  });

  test('flags AI-estimated values as estimates, never measured data (#1051)', () => {
    expect(buildNutritionDisclaimer(true, false)).toContain(
      'Some values are AI estimates, not measured data',
    );
    expect(buildNutritionDisclaimer(false, false)).not.toContain(
      'AI estimates',
    );
  });

  test('carries the ODbL attribution when OFF values contributed (#1051)', () => {
    expect(buildNutritionDisclaimer(false, true)).toContain(
      'Open Food Facts contributors',
    );
    expect(buildNutritionDisclaimer(false, true)).toContain(
      'Open Database License (ODbL)',
    );
    expect(buildNutritionDisclaimer(false, false)).not.toContain('ODbL');
  });
});

describe('AI portion flag (#1279)', () => {
  test('a contribution scaled by an AI-estimated portion flags the total', () => {
    const totals = sumIngredientNutrition([
      {
        values: {
          caloriesKcal: 100,
          proteinG: 10,
          carbsG: 0,
          fiberG: 0,
          fatG: 0,
          sodiumMg: 0,
          sugarG: 0,
        },
        grams: 50,
        provenance: 'usda_fdc',
        usedAiPortion: true,
      },
    ]);
    expect(totals.contributingCount).toBe(1);
    expect(totals.hasAiEstimate).toBe(true);
    expect(totals.calories).toBe(50);
  });
});

describe('serving-unit ingredients in totals (#1383)', () => {
  test('both protein-powder scoop lines of the blueberry loaf count', () => {
    // Whey label values per 100 g: the DB serving store's scoop
    // (migration 046) is ~120 cal / ~24 g protein. Neither line
    // carries a source portion, so the store supplies the grams.
    const weights: ReferenceWeights = {
      count: {},
      whole: {},
      part: {},
      serving: {'protein powder scoop': 30},
      garnish: {},
    };
    const whey = values({
      caloriesKcal: 400,
      proteinG: 80,
      carbsG: 10,
      fatG: 3,
    });
    const result = sumIngredientNutrition([
      contribution({
        values: whey,
        grams: unitToGrams(1.75, 'scoops', 'vanilla protein powder', null, false, weights),
        provenance: 'open_food_facts',
      }),
      contribution({
        values: whey,
        grams: unitToGrams(0.5, 'scoops', 'vanilla protein powder', null, false, weights),
        provenance: 'open_food_facts',
      }),
    ]);
    expect(result.contributingCount).toBe(2);
    expect(result.skippedCount).toBe(0);
    expect(result.preparedWeightG).toBe(67.5);
    expect(result.calories).toBe(270);
    expect(result.proteinG).toBe(54);
    // Provenance follows the values' source: OFF, not AI.
    expect(result.hasOff).toBe(true);
    expect(result.hasAiEstimate).toBe(false);
  });
});

describe('buildPartialNutritionDisclaimer (#1285 tranche 7)', () => {
  test('uses the singular form for exactly one skipped ingredient', () => {
    expect(buildPartialNutritionDisclaimer(false, false, 1)).toContain(
      '1 ingredient could not be counted',
    );
    expect(buildPartialNutritionDisclaimer(false, false, 2)).toContain(
      '2 ingredients could not be counted',
    );
  });
});

describe('sumIngredientNutrition mixed known/unknown sugar+sodium (#1285 tranche 6)', () => {
  test('accumulates onto a null running total when a later ingredient knows sugar/sodium', () => {
    const result = sumIngredientNutrition([
      contribution({values: values({sugarG: null, sodiumMg: null})}),
      contribution(),
    ]);
    // Final totals stay unknown (one contributor lacked them), but the
    // accumulation branch must still run for the known contributor.
    expect(result.contributingCount).toBe(2);
    expect(result.sugarG).toBeNull();
    expect(result.sodiumMg).toBeNull();
  });
});
