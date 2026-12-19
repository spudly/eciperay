import {jest} from '@jest/globals';

import {
  lookupIngredientNutrition,
  toIngredientNutritionRow,
} from './ingredientNutritionLookup.js';
import {normalizeIngredientName, scoreNameMatch} from './matching.js';
import {getNutritionConfig} from './nutritionConfig.js';
import type {NutritionCandidate} from './types.js';

const candidate = (
  overrides: Partial<NutritionCandidate>,
): NutritionCandidate => ({
  provenance: 'usda_fdc',
  sourceRef: '171077',
  sourceDataset: 'foundation',
  sourceBrand: null,
  matchedName: 'Chicken breast',
  values: {
    caloriesKcal: 120,
    proteinG: 22.5,
    carbsG: 0,
    fiberG: 0,
    fatG: 2.6,
    sodiumMg: 45,
    sugarG: 0,
  },
  score: 1,
  ...overrides,
});

const offCandidate = candidate({
  provenance: 'open_food_facts',
  sourceRef: '3017620422003',
  sourceDataset: null,
  sourceBrand: 'Acme',
  matchedName: 'Chicken breast',
});

const config = getNutritionConfig({USDA_FDC_API_KEY: 'test-key'});

const searchFn = () =>
  jest.fn<(query: string) => Promise<NutritionCandidate[]>>();

describe('normalizeIngredientName / scoreNameMatch', () => {
  test('normalizes case, punctuation, and parenthetical qualifiers', () => {
    expect(normalizeIngredientName(' Chicken Breast (boneless, raw)! ')).toBe(
      'chicken breast',
    );
  });

  test('scores exact matches 1 and unrelated names 0', () => {
    expect(scoreNameMatch('chicken breast', 'Chicken Breast')).toBe(1);
    expect(scoreNameMatch('chicken breast', 'tofu')).toBe(0);
    expect(scoreNameMatch('', 'tofu')).toBe(0);
    expect(scoreNameMatch('chicken breast', '')).toBe(0);
  });
});

describe('lookupIngredientNutrition', () => {
  test('returns the USDA match and never calls OFF', async () => {
    const searchOff = searchFn().mockResolvedValue([offCandidate]);
    const result = await lookupIngredientNutrition('Chicken breast', {
      config,
      searchUsda: searchFn().mockResolvedValue([candidate({})]),
      searchOff,
    });
    expect(result.kind).toBe('matched');
    if (result.kind === 'matched') {
      expect(result.candidate.provenance).toBe('usda_fdc');
      expect(result.candidate.sourceRef).toBe('171077');
    }
    expect(searchOff).not.toHaveBeenCalled();
    expect(result.normalizedName).toBe('chicken breast');
  });

  test('falls back to OFF only on a USDA no-match', async () => {
    const result = await lookupIngredientNutrition('Chicken breast', {
      config,
      searchUsda: searchFn().mockResolvedValue([]),
      searchOff: searchFn().mockResolvedValue([offCandidate]),
    });
    expect(result.kind).toBe('matched');
    if (result.kind === 'matched') {
      expect(result.candidate.provenance).toBe('open_food_facts');
      expect(result.candidate.sourceRef).toBe('3017620422003');
    }
  });

  test('skips USDA without a key via the real client and still matches OFF', async () => {
    const result = await lookupIngredientNutrition('Chicken breast', {
      config: getNutritionConfig({}),
      searchOff: searchFn().mockResolvedValue([offCandidate]),
    });
    expect(result.kind).toBe('matched');
    if (result.kind === 'matched') {
      expect(result.candidate.provenance).toBe('open_food_facts');
    }
  });

  test('returns unconfirmed candidates when nothing clears the threshold', async () => {
    const weak = candidate({matchedName: 'Chicken stock', score: 0.5});
    const result = await lookupIngredientNutrition('Chicken breast', {
      config,
      searchUsda: searchFn().mockResolvedValue([weak]),
      searchOff: searchFn().mockResolvedValue([]),
    });
    expect(result.kind).toBe('unconfirmed');
    if (result.kind === 'unconfirmed') {
      expect(result.candidates).toEqual([weak]);
    }
  });

  test('returns no_match when both sources miss', async () => {
    const result = await lookupIngredientNutrition('Unobtainium', {
      config,
      searchUsda: searchFn().mockResolvedValue([]),
      searchOff: searchFn().mockResolvedValue([]),
    });
    expect(result).toMatchObject({kind: 'no_match', candidates: []});
  });

  test('a USDA failure falls through to OFF and is recorded', async () => {
    const result = await lookupIngredientNutrition('Chicken breast', {
      config,
      searchUsda: searchFn().mockRejectedValue(new Error('rate limited')),
      searchOff: searchFn().mockResolvedValue([offCandidate]),
    });
    expect(result.kind).toBe('matched');
    expect(result.sourceErrors).toEqual(['usda: rate limited']);
  });

  test('both sources failing yields no_match with both errors recorded', async () => {
    const result = await lookupIngredientNutrition('Chicken breast', {
      config,
      searchUsda: searchFn().mockRejectedValue('boom'),
      searchOff: searchFn().mockRejectedValue(new Error('down')),
    });
    expect(result.kind).toBe('no_match');
    expect(result.sourceErrors).toEqual(['usda: boom', 'off: down']);
  });
});

describe('toIngredientNutritionRow', () => {
  test('maps a candidate to the migration-039 cache row with provenance', () => {
    const row = toIngredientNutritionRow(
      candidate({}),
      'chicken breast',
      'auto',
      new Date('2026-12-11T00:00:00.000Z'),
    );
    expect(row).toEqual({
      normalizedName: 'chicken breast',
      displayName: 'Chicken breast',
      caloriesKcal: 120,
      proteinG: 22.5,
      carbsG: 0,
      fiberG: 0,
      fatG: 2.6,
      sodiumMg: 45,
      sugarG: 0,
      provenance: 'usda_fdc',
      sourceRef: '171077',
      sourceDataset: 'foundation',
      sourceBrand: null,
      matchStatus: 'auto',
      matchedName: 'Chicken breast',
      portions: [],
      portionsAreAiEstimate: false,
      lastCheckedAt: '2026-12-11T00:00:00.000Z',
    });
  });
});

describe('lookupIngredientNutrition default search functions (#1285 tranche 7)', () => {
  test('runs the default USDA and OFF searches when no search functions are injected', async () => {
    const deadEndConfig = {
      ...getNutritionConfig({}),
      usdaApiKey: undefined,
      offBaseUrl: 'http://127.0.0.1:1',
    };
    const result = await lookupIngredientNutrition('Chicken breast', {
      config: deadEndConfig,
    });
    // USDA is skipped for lack of a key (its default search returns []
    // without a call); the OFF default search fails against the dead
    // base URL and is recorded as a source error instead of throwing.
    expect(result.kind).toBe('no_match');
    expect(result.sourceErrors.some(error => error.startsWith('off:'))).toBe(
      true,
    );
  });
});

describe('lookupIngredientNutrition default config (#1285 tranche 8)', () => {
  test('reads the nutrition config from the environment when none is injected', async () => {
    const result = await lookupIngredientNutrition('Chicken breast', {
      searchUsda: async () => [],
      searchOff: async () => [],
    });
    expect(result.kind).toBe('no_match');
    expect(result.normalizedName).toBe('chicken breast');
  });
});
