import {jest} from '@jest/globals';

/**
 * Coverage for the #1051 nutrition-match confirmation queue
 * handlers (#1285 tranche 2): list assembly (skipping ingredients
 * whose candidates vanished, bigint usage counts), and the
 * confirm/reject validation + outcome mapping. The candidate store
 * is mocked; the query function is a stub.
 */

const mockListCandidates = jest.fn<() => Promise<unknown[]>>();
const mockConfirm = jest.fn<() => Promise<{outcome: string}>>();
const mockReject = jest.fn<() => Promise<{outcome: string}>>();

jest.unstable_mockModule('../../lib/nutrition/nutritionCandidates.js', () => ({
  listNutritionCandidates: mockListCandidates,
  confirmNutritionCandidate: mockConfirm,
  rejectNutritionCandidates: mockReject,
}));

const {
  adminConfirmNutritionMatch,
  adminRejectNutritionMatch,
  listNutritionMatches,
} = await import('./nutritionMatches.js');

const NUTRITION_ID = '11111111-1111-4111-8111-111111111111';
const CANDIDATE_ID = '22222222-2222-4222-8222-222222222222';

const candidate = {
  id: CANDIDATE_ID,
  provenance: 'usda',
  sourceRef: 'usda:123',
  sourceDataset: 'foundation',
  sourceBrand: null,
  matchedName: 'Flour, all-purpose',
  score: 0.91,
  values: {
    caloriesKcal: 364,
    proteinG: 10,
    carbsG: 76,
    fiberG: 2.7,
    fatG: 1,
    sodiumMg: 2,
  },
};

const makeRes = () => {
  const res = {
    status: jest.fn<() => unknown>(),
    json: jest.fn<() => unknown>(),
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

const makeReq = (nutritionId: string, body?: unknown) =>
  ({params: {nutritionId}, body}) as never;

const queryReturning = (rows: unknown[]) =>
  jest.fn<() => Promise<{rows: unknown[]}>>().mockResolvedValue({rows}) as never;

describe('listNutritionMatches (#1285)', () => {
  it('maps rows with candidates and numeric usage counts', async () => {
    mockListCandidates.mockResolvedValue([candidate]);
    const matches = await listNutritionMatches(
      queryReturning([
        {nutrition_id: NUTRITION_ID, ingredient_name: 'flour', usage_count: '7'},
      ]),
    );
    expect(matches).toEqual([
      {
        nutritionId: NUTRITION_ID,
        ingredientName: 'flour',
        usageCount: 7,
        candidates: [
          {
            candidateId: CANDIDATE_ID,
            provenance: 'usda',
            sourceRef: 'usda:123',
            sourceDataset: 'foundation',
            sourceBrand: null,
            matchedName: 'Flour, all-purpose',
            score: 0.91,
            caloriesKcal: 364,
            proteinG: 10,
            carbsG: 76,
            fiberG: 2.7,
            fatG: 1,
            sodiumMg: 2,
          },
        ],
      },
    ]);
  });

  it('skips rows whose candidates vanished and coerces bad counts to 0', async () => {
    mockListCandidates
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([candidate]);
    const matches = await listNutritionMatches(
      queryReturning([
        {nutrition_id: 'gone', ingredient_name: 'gone', usage_count: 3},
        {nutrition_id: NUTRITION_ID, ingredient_name: 'flour', usage_count: 'x'},
      ]),
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]?.usageCount).toBe(0);
  });
});

describe('adminConfirmNutritionMatch (#1285)', () => {
  it('rejects a non-uuid nutrition id with 400', async () => {
    const res = makeRes();
    await adminConfirmNutritionMatch(
      makeReq('not-a-uuid', {candidateId: CANDIDATE_ID}),
      res as never,
      queryReturning([]),
    );
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('rejects a missing or non-uuid candidate id with 400', async () => {
    const res = makeRes();
    await adminConfirmNutritionMatch(
      makeReq(NUTRITION_ID, {candidateId: 42}),
      res as never,
      queryReturning([]),
    );
    expect(res.status).toHaveBeenCalledWith(400);
    const res2 = makeRes();
    await adminConfirmNutritionMatch(
      makeReq(NUTRITION_ID, undefined),
      res2 as never,
      queryReturning([]),
    );
    expect(res2.status).toHaveBeenCalledWith(400);
  });

  it('maps a missing match to 404', async () => {
    mockConfirm.mockResolvedValue({outcome: 'not-found'});
    const res = makeRes();
    await adminConfirmNutritionMatch(
      makeReq(NUTRITION_ID, {candidateId: CANDIDATE_ID}),
      res as never,
      queryReturning([]),
    );
    expect(res.status).toHaveBeenCalledWith(404);
    expect(mockConfirm).toHaveBeenCalledWith(
      NUTRITION_ID,
      CANDIDATE_ID,
      expect.anything(),
    );
  });

  it('confirms with the nutrition-match-confirmed outcome', async () => {
    mockConfirm.mockResolvedValue({outcome: 'confirmed'});
    const res = makeRes();
    await adminConfirmNutritionMatch(
      makeReq(NUTRITION_ID, {candidateId: CANDIDATE_ID}),
      res as never,
      queryReturning([]),
    );
    expect(res.json).toHaveBeenCalledWith({
      recipeId: NUTRITION_ID,
      outcome: 'nutrition-match-confirmed',
    });
  });
});

describe('adminRejectNutritionMatch (#1285)', () => {
  it('maps a non-uuid nutrition id to 404', async () => {
    const res = makeRes();
    await adminRejectNutritionMatch(
      makeReq('nope'),
      res as never,
      queryReturning([]),
    );
    expect(res.status).toHaveBeenCalledWith(404);
    expect(mockReject).not.toHaveBeenCalled();
  });

  it('maps a missing match to 404', async () => {
    mockReject.mockResolvedValue({outcome: 'not-found'});
    const res = makeRes();
    await adminRejectNutritionMatch(
      makeReq(NUTRITION_ID),
      res as never,
      queryReturning([]),
    );
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('rejects with the nutrition-match-rejected outcome', async () => {
    mockReject.mockResolvedValue({outcome: 'rejected'});
    const res = makeRes();
    await adminRejectNutritionMatch(
      makeReq(NUTRITION_ID),
      res as never,
      queryReturning([]),
    );
    expect(res.json).toHaveBeenCalledWith({
      recipeId: NUTRITION_ID,
      outcome: 'nutrition-match-rejected',
    });
  });
});
