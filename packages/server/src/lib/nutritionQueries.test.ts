import {createMockQuery} from '../test/mockQuery.js';
import {makeQueryResult} from '../test/fixtures/queryResult.js';

import {
  GET_VERSION_INGREDIENTS_SQL,
  GET_VERSION_NUTRITION_SQL,
  SET_NUTRITION_FAILED_SQL,
  SET_NUTRITION_PENDING_SQL,
  UPDATE_VERSION_NUTRITION_SQL,
  fetchVersionIngredients,
  fetchVersionNutrition,
  mapRowToNutritionInfo,
  markNutritionFailed,
  markNutritionPending,
  type VersionNutritionRow,
} from './nutritionQueries.js';

const readyRow = (): VersionNutritionRow => ({
  version_id: 'v1',
  recipe_id: 'r1',
  servings: 2,
  title: 'Soup',
  calories: 300,
  protein_g: 15,
  carbs_g: 30,
  fat_g: 8,
  fiber_g: null,
  sugar_g: null,
  sodium_mg: null,
  prepared_weight_g: 500,
  satiety_score: 55,
  nutrition_status: 'ready',
  nutrition_disclaimer: null,
  nutrition_updated_at: '2024-01-01T00:00:00.000Z',
});

describe('mapRowToNutritionInfo', () => {
  test('maps ready rows and rejects incomplete ones', () => {
    expect(mapRowToNutritionInfo(readyRow())).toEqual({
      servings: 2,
      calories: 300,
      proteinG: 15,
      carbsG: 30,
      fatG: 8,
      fiberG: null,
      sugarG: null,
      sodiumMg: null,
      preparedWeightG: 500,
      disclaimer: '',
      satietyScore: 55,
      status: 'ready',
      containsAiEstimate: true,
      containsOffValues: false,
    });
    expect(
      mapRowToNutritionInfo({...readyRow(), nutrition_status: 'failed'}),
    ).toBeNull();
    expect(mapRowToNutritionInfo({...readyRow(), calories: null})).toBeNull();
  });

  test('rounds raw stored floats to label precision (#1271)', () => {
    expect(
      mapRowToNutritionInfo({
        ...readyRow(),
        calories: 35.3,
        protein_g: 8.64,
        carbs_g: 0.075,
        fat_g: 0.000625,
        fiber_g: 1.26,
        sugar_g: 2.449,
        sodium_mg: 67.446875,
        prepared_weight_g: 2008.954,
      }),
    ).toMatchObject({
      calories: 35,
      proteinG: 8.6,
      carbsG: 0.1,
      fatG: 0,
      fiberG: 1.3,
      sugarG: 2.4,
      sodiumMg: 67,
      preparedWeightG: 2009,
    });
  });
});

describe('nutrition query helpers', () => {
  test('fetch helpers return rows and marks update status', async () => {
    const nutrition = readyRow();
    const queryFn = createMockQuery();
    queryFn
      .mockResolvedValueOnce(makeQueryResult([nutrition]))
      .mockResolvedValueOnce(makeQueryResult([]))
      .mockResolvedValueOnce(
        makeQueryResult([
          {
            id: 'i1',
            kind: 'ingredient',
            nutrition_id: null,
            name: 'salt',
            quantity: 1,
            unit: 'tsp',
          },
        ]),
      )
      .mockResolvedValue(makeQueryResult([]));

    await expect(fetchVersionNutrition('v1', queryFn)).resolves.toEqual(
      nutrition,
    );
    await expect(fetchVersionNutrition('missing', queryFn)).resolves.toBeNull();
    await expect(fetchVersionIngredients('v1', queryFn)).resolves.toEqual([
      {
        id: 'i1',
        kind: 'ingredient',
        nutrition_id: null,
        name: 'salt',
        quantity: 1,
        unit: 'tsp',
      },
    ]);
    await markNutritionPending('v1', queryFn);
    await markNutritionFailed('v1', queryFn);


    expect(queryFn).toHaveBeenCalledWith(GET_VERSION_NUTRITION_SQL, ['v1']);
    expect(queryFn).toHaveBeenCalledWith(GET_VERSION_INGREDIENTS_SQL, ['v1']);
    expect(queryFn).toHaveBeenCalledWith(SET_NUTRITION_PENDING_SQL, ['v1']);
    expect(queryFn).toHaveBeenCalledWith(SET_NUTRITION_FAILED_SQL, ['v1']);
    // #1276: status is parameterized so a refresh with skipped
    // ingredients can persist 'partial' instead of always 'ready'.
    expect(UPDATE_VERSION_NUTRITION_SQL).toContain(
      'nutrition_status = $14',
    );
  });

  test('fetchVersionIngredients coerces pg numeric-string quantities to numbers (#1235)', async () => {
    const queryFn = createMockQuery();
    queryFn.mockResolvedValueOnce(
      makeQueryResult([
        {
          id: 'i1',
          kind: 'ingredient',
          nutrition_id: null,
          name: 'gelatin',
          // node-pg returns the `numeric` quantity column as a string;
          // left uncoerced it failed unitToGrams' Number.isFinite guard
          // and every ingredient was skipped in production.
          quantity: '80',
          unit: 'g',
        },
        {
          id: 'i2',
          kind: 'ingredient',
          nutrition_id: null,
          name: 'sugar',
          quantity: '2.5',
          unit: 'tbsp',
        },
        {
          id: 'i3',
          kind: 'ingredient',
          nutrition_id: null,
          name: 'salt',
          quantity: null,
          unit: null,
        },
        {
          id: 'i4',
          kind: 'ingredient',
          nutrition_id: null,
          name: 'mystery',
          quantity: 'not-a-number',
          unit: 'g',
        },
      ]),
    );

    await expect(fetchVersionIngredients('v1', queryFn)).resolves.toEqual([
      expect.objectContaining({name: 'gelatin', quantity: 80}),
      expect.objectContaining({name: 'sugar', quantity: 2.5}),
      expect.objectContaining({name: 'salt', quantity: null}),
      expect.objectContaining({name: 'mystery', quantity: null}),
    ]);
  });
});
