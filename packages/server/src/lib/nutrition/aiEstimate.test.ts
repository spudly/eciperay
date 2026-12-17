import {anthropicCreateSpy, nockAnthropicMessage} from '../../test/mockNockAnthropic.js';

import {
  estimateIngredientNutritionFromAi,
  toAiEstimateRow,
} from './aiEstimate.js';

describe('estimateIngredientNutritionFromAi', () => {
  test('asks for per-100g values for the single ingredient and maps them', async () => {
    nockAnthropicMessage(
      JSON.stringify({
        calories: 165,
        proteinG: 31,
        carbsG: 0,
        fatG: 3.6,
        fiberG: 0,
        sugarG: 0,
        sodiumMg: 74,
        disclaimer: 'Estimated.',
      }),
    );
    const values = await estimateIngredientNutritionFromAi('chicken breast');
    expect(values).toEqual({
      caloriesKcal: 165,
      proteinG: 31,
      carbsG: 0,
      fiberG: 0,
      fatG: 3.6,
      sodiumMg: 74,
      sugarG: 0,
    });
    const call = anthropicCreateSpy.mock.calls.at(-1) as unknown as [
      {messages: {content: string}[]},
    ];
    expect(call[0].messages[0]?.content).toContain(
      'Estimate nutrition per 100g for the ingredient "chicken breast"',
    );
  });

  test('keeps nullable fiber/sugar/sodium null (net carbs stay omitted)', async () => {
    nockAnthropicMessage(
      JSON.stringify({
        calories: 50,
        proteinG: 1,
        carbsG: 12,
        fatG: 0.2,
        fiberG: null,
        sugarG: null,
        sodiumMg: null,
        disclaimer: 'Estimated.',
      }),
    );
    const values = await estimateIngredientNutritionFromAi('mystery powder');
    expect(values.fiberG).toBeNull();
    expect(values.sugarG).toBeNull();
    expect(values.sodiumMg).toBeNull();
  });
});

describe('toAiEstimateRow', () => {
  test('stores the estimate with ai-estimate provenance and no source reference', () => {
    const row = toAiEstimateRow(
      {
        caloriesKcal: 118,
        proteinG: 21,
        carbsG: 0.5,
        fiberG: 0,
        fatG: 3,
        sodiumMg: 50,
        sugarG: 0.2,
      },
      'Chicken Breast',
      'chicken breast',
      'auto',
      new Date('2026-12-11T00:00:00.000Z'),
    );
    expect(row).toEqual({
      normalizedName: 'chicken breast',
      displayName: 'Chicken Breast',
      caloriesKcal: 118,
      proteinG: 21,
      carbsG: 0.5,
      fiberG: 0,
      fatG: 3,
      sodiumMg: 50,
      sugarG: 0.2,
      provenance: 'ai-estimate',
      sourceRef: null,
      sourceDataset: null,
      sourceBrand: null,
      matchStatus: 'auto',
      matchedName: null,
      portions: [],
      portionsAreAiEstimate: false,
      lastCheckedAt: '2026-12-11T00:00:00.000Z',
    });
  });
});
