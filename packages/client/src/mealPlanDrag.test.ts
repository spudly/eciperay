import type {MealDetail, MealPlanDetail, MealPlanEntry} from '@eciperay/types';

import {
  buildMealInputsForMemberMove,
  buildWrappedMealInput,
  mealPlanDayDropId,
  mealPlanEntryDragId,
  mealPlanEntryEditForDragIds,
  mealPlanEntryEditForDrop,
  mealPlanMealDropId,
  mealPlanMemberDragId,
  parseMealPlanDropId,
  parseMealPlanEntryDragId,
  parseMealPlanMemberDragId,
} from './mealPlanDrag.js';
import {mealPlanDragOutcomeForDragIds} from './mealPlanDragOutcome.js';
import {
  applyMealPlanEdit,
  buildMealPlanInputFromDetail,
  mealPlanEntryClientKey,
} from './mealPlanInlineEdits.js';

const recipeEntry = (
  id: string,
  overrides: Partial<Extract<MealPlanEntry, {type: 'recipe'}>> = {},
): MealPlanEntry => ({
  type: 'recipe',
  id,
  recipeId: `r-${id}`,
  sortOrder: 0,
  quantity: 1,
  day: '2026-10-19',
  servingsToCook: 4,
  servingsToEat: 4,
  title: `Recipe ${id}`,
  imageUrl: null,
  recipeServings: 4,
  accessLost: false,
  nutrition: null,
  satietyScore: null,
  nutritionStatus: null,
  calories: null,
  proteinG: null,
  carbsG: null,
  fatG: null,
  ...overrides,
});

const mealEntry = (
  id: string,
  overrides: Partial<Extract<MealPlanEntry, {type: 'meal'}>> = {},
): MealPlanEntry => ({
  type: 'meal',
  id,
  mealId: `m-${id}`,
  sortOrder: 0,
  quantity: 1,
  day: '2026-10-19',
  title: `Meal ${id}`,
  memberCount: 2,
  recipeCount: 2,
  nutrition: null,
  ...overrides,
});

const plan = (entries: MealPlanEntry[]): MealPlanDetail => ({
  id: 'plan-1',
  userId: 'user-1',
  title: 'This week',
  notes: 'notes',
  startsOn: '2026-10-19',
  endsOn: '2026-10-25',
  entryCount: entries.length,
  nutrition: null,
  goalProgress: null,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-02T00:00:00.000Z',
  entries,
});

const keyOf = (entries: MealPlanEntry[], index: number): string => {
  const entry = entries[index];
  if (entry === undefined) {
    throw new Error(`expected an entry at index ${index}`);
  }
  return mealPlanEntryClientKey(entry);
};

const ids = (entries: MealPlanEntry[]): string[] => entries.map(e => e.id);

describe('moveEntry edit (applyMealPlanEdit)', () => {
  // Mon: a (meal), b (recipe) — Tue: c (recipe), d (meal)
  const base = () =>
    plan([
      mealEntry('a'),
      recipeEntry('b'),
      recipeEntry('c', {day: '2026-10-20'}),
      mealEntry('d', {day: '2026-10-20'}),
    ]);

  test('reorders within a day by inserting before the target entry', () => {
    const p = base();
    const edited = applyMealPlanEdit(p, {
      type: 'moveEntry',
      clientKey: keyOf(p.entries, 1),
      targetDay: '2026-10-19',
      targetClientKey: keyOf(p.entries, 0),
      placement: 'before',
    });
    expect(ids(edited.entries)).toEqual(['b', 'a', 'c', 'd']);
    expect(ids(p.entries)).toEqual(['a', 'b', 'c', 'd']);
  });

  test('moves across days, appended after the target day\u2019s entries', () => {
    const p = base();
    const edited = applyMealPlanEdit(p, {
      type: 'moveEntry',
      clientKey: keyOf(p.entries, 0),
      targetDay: '2026-10-20',
    });
    expect(ids(edited.entries)).toEqual(['b', 'c', 'd', 'a']);
    expect(edited.entries[3]?.day).toBe('2026-10-20');
    // The whole-plan input carries the new order + day.
    const input = buildMealPlanInputFromDetail(edited);
    expect(input.entries.map(e => ('mealId' in e ? e.mealId : e.recipeId))).toEqual([
      'r-b',
      'r-c',
      'm-d',
      'm-a',
    ]);
    expect(input.entries[3]?.day).toBe('2026-10-20');
  });

  test('moves across days inserting before a named entry of that day', () => {
    const p = base();
    const edited = applyMealPlanEdit(p, {
      type: 'moveEntry',
      clientKey: keyOf(p.entries, 1),
      targetDay: '2026-10-20',
      targetClientKey: keyOf(p.entries, 3),
      placement: 'before',
    });
    expect(ids(edited.entries)).toEqual(['a', 'c', 'b', 'd']);
    expect(edited.entries[2]?.day).toBe('2026-10-20');
  });

  test('placement after inserts immediately after the target', () => {
    const p = base();
    const edited = applyMealPlanEdit(p, {
      type: 'moveEntry',
      clientKey: keyOf(p.entries, 0),
      targetDay: '2026-10-19',
      targetClientKey: keyOf(p.entries, 1),
      placement: 'after',
    });
    expect(ids(edited.entries)).toEqual(['b', 'a', 'c', 'd']);
  });

  test('an unknown key is a no-op; a vanished target degrades to the day append', () => {
    const p = base();
    expect(
      applyMealPlanEdit(p, {
        type: 'moveEntry',
        clientKey: 'meal:nope@2026-10-19',
        targetDay: '2026-10-20',
      }).entries,
    ).toEqual(p.entries);
    const edited = applyMealPlanEdit(p, {
      type: 'moveEntry',
      clientKey: keyOf(p.entries, 0),
      targetDay: '2026-10-21',
      targetClientKey: 'recipe:gone@2026-10-21',
    });
    expect(ids(edited.entries)).toEqual(['b', 'c', 'd', 'a']);
    expect(edited.entries[3]?.day).toBe('2026-10-21');
  });
});

describe('drag/drop ids', () => {
  test('round-trip through their parsers', () => {
    const key = 'recipe:r-a@2026-10-19';
    expect(parseMealPlanEntryDragId(mealPlanEntryDragId(key))).toBe(key);
    expect(parseMealPlanDropId(mealPlanDayDropId('2026-10-20'))).toEqual({
      kind: 'day',
      day: '2026-10-20',
    });
    expect(parseMealPlanDropId(mealPlanMealDropId(key))).toEqual({
      kind: 'mealEntry',
      clientKey: key,
    });
    expect(parseMealPlanDropId(mealPlanEntryDragId(key))).toEqual({
      kind: 'entry',
      clientKey: key,
    });
    expect(parseMealPlanEntryDragId('day:2026-10-20')).toBeNull();
    expect(parseMealPlanDropId('foreign')).toBeNull();
  });
});

describe('mealPlanEntryEditForDrop / ForDragIds', () => {
  const entries = () => [
    mealEntry('a'),
    recipeEntry('b'),
    recipeEntry('c', {day: '2026-10-20'}),
  ];

  test('drop on a day appends the entry to that day', () => {
    const list = entries();
    expect(
      mealPlanEntryEditForDrop(list, keyOf(list, 0), {
        kind: 'day',
        day: '2026-10-20',
      }),
    ).toEqual({
      type: 'moveEntry',
      clientKey: keyOf(list, 0),
      targetDay: '2026-10-20',
    });
  });

  test('drop on another entry inserts before it, on its day', () => {
    const list = entries();
    expect(
      mealPlanEntryEditForDrop(list, keyOf(list, 1), {
        kind: 'entry',
        clientKey: keyOf(list, 2),
      }),
    ).toEqual({
      type: 'moveEntry',
      clientKey: keyOf(list, 1),
      targetDay: '2026-10-20',
      targetClientKey: keyOf(list, 2),
      placement: 'before',
    });
  });

  test('self-drops, meal-entry drops, and unknown keys resolve to null', () => {
    const list = entries();
    expect(
      mealPlanEntryEditForDrop(list, keyOf(list, 0), {
        kind: 'entry',
        clientKey: keyOf(list, 0),
      }),
    ).toBeNull();
    expect(
      mealPlanEntryEditForDrop(list, keyOf(list, 1), {
        kind: 'mealEntry',
        clientKey: keyOf(list, 0),
      }),
    ).toBeNull();
    expect(
      mealPlanEntryEditForDrop(list, 'recipe:nope@', {
        kind: 'day',
        day: '2026-10-20',
      }),
    ).toBeNull();
  });

  test('raw drag ids resolve end-to-end; foreign or missing over ids are null', () => {
    const list = entries();
    expect(
      mealPlanEntryEditForDragIds(
        list,
        mealPlanEntryDragId(keyOf(list, 0)),
        mealPlanDayDropId('2026-10-20'),
      ),
    ).toMatchObject({type: 'moveEntry', targetDay: '2026-10-20'});
    expect(
      mealPlanEntryEditForDragIds(list, mealPlanEntryDragId(keyOf(list, 0)), null),
    ).toBeNull();
    expect(
      mealPlanEntryEditForDragIds(list, 'nope', mealPlanDayDropId('2026-10-20')),
    ).toBeNull();
  });
});

const mealDetail = (
  id: string,
  recipeIds: string[],
): MealDetail => ({
  id,
  userId: 'user-1',
  title: `Meal ${id}`,
  notes: null,
  memberCount: recipeIds.length,
  recipeCount: recipeIds.length,
  nutrition: null,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-02T00:00:00.000Z',
  members: recipeIds.map((recipeId, index) => ({
    recipeId,
    sortOrder: index,
    servingsToCook: 4,
    servingsToEat: 2,
    title: `Recipe ${recipeId}`,
    imageUrl: null,
    recipeServings: 4,
    accessLost: false,
    satietyScore: null,
    nutritionStatus: null,
    calories: null,
    proteinG: null,
    carbsG: null,
    fatG: null,
  })),
  ingredients: [],
});

describe('buildMealInputsForMemberMove', () => {
  test('removes from the source and appends to the target at the same servings', () => {
    const result = buildMealInputsForMemberMove(
      mealDetail('source', ['r-1', 'r-2']),
      mealDetail('target', ['r-3']),
      'r-1',
    );
    expect(result?.sourceInput.recipes.map(r => r.recipeId)).toEqual(['r-2']);
    expect(result?.targetInput.recipes).toEqual([
      {recipeId: 'r-3', servingsToCook: 4, servingsToEat: 2},
      {recipeId: 'r-1', servingsToCook: 4, servingsToEat: 2},
    ]);
    expect(result?.sourceInput.expectedUpdatedAt).toBe('2026-10-02T00:00:00.000Z');
  });

  test('null when the recipe is not in the source or already in the target', () => {
    expect(
      buildMealInputsForMemberMove(
        mealDetail('source', ['r-2']),
        mealDetail('target', []),
        'r-1',
      ),
    ).toBeNull();
    expect(
      buildMealInputsForMemberMove(
        mealDetail('source', ['r-1']),
        mealDetail('target', ['r-1']),
        'r-1',
      ),
    ).toBeNull();
  });
});

describe('buildWrappedMealInput', () => {
  test('a dropped recipe becomes the sole member of the new meal', () => {
    expect(
      buildWrappedMealInput({
        title: 'Roast',
        member: {
          kind: 'recipe',
          recipeId: 'r-1',
          servingsToCook: 4,
          servingsToEat: 4,
        },
      }),
    ).toEqual({
      title: 'Roast',
      notes: null,
      recipes: [{recipeId: 'r-1', servingsToCook: 4, servingsToEat: 4}],
      ingredients: [],
    });
  });

  test('a dropped direct ingredient becomes the sole ingredient member', () => {
    expect(
      buildWrappedMealInput({
        title: 'Salt',
        member: {
          kind: 'ingredient',
          name: 'Salt',
          quantity: 1,
          unit: 'tsp',
          servingsToCook: 4,
          servingsToEat: 4,
        },
      }),
    ).toEqual({
      title: 'Salt',
      notes: null,
      recipes: [],
      ingredients: [
        {
          name: 'Salt',
          quantity: 1,
          unit: 'tsp',
          servingsToCook: 4,
          servingsToEat: 4,
        },
      ],
    });
  });
});

describe('mealPlanMemberDragId / parseMealPlanMemberDragId', () => {
  test('round-trips a source entry key containing colons', () => {
    const sourceKey = keyOf([mealEntry('a')], 0);
    const id = mealPlanMemberDragId(sourceKey, 'r-9');
    expect(parseMealPlanMemberDragId(id)).toEqual({
      sourceEntryClientKey: sourceKey,
      recipeId: 'r-9',
    });
  });

  test('rejects foreign and malformed ids', () => {
    expect(parseMealPlanMemberDragId('entry:meal:m-a@2026-10-19')).toBeNull();
    expect(parseMealPlanMemberDragId('member:')).toBeNull();
    expect(parseMealPlanMemberDragId('member:meal:m-a@2026-10-19:')).toBeNull();
  });
});

describe('mealPlanDragOutcomeForDragIds', () => {
  const entries = [
    mealEntry('a'),
    mealEntry('b', {day: '2026-10-20'}),
    recipeEntry('c', {day: '2026-10-20'}),
  ];

  test('an entry dropped on a day resolves to the plan edit', () => {
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        mealPlanEntryDragId(keyOf(entries, 2)),
        mealPlanDayDropId('2026-10-19'),
      ),
    ).toEqual({
      kind: 'planEdit',
      edit: {
        type: 'moveEntry',
        clientKey: keyOf(entries, 2),
        targetDay: '2026-10-19',
      },
    });
  });

  test('a recipe entry dropped on a meal entry joins the meal', () => {
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        mealPlanEntryDragId(keyOf(entries, 2)),
        mealPlanMealDropId(keyOf(entries, 0)),
      ),
    ).toEqual({
      kind: 'recipeEntryToMeal',
      entryClientKey: keyOf(entries, 2),
      mealEntryClientKey: keyOf(entries, 0),
    });
  });

  test('a meal entry dropped on a meal entry is a no-op', () => {
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        mealPlanEntryDragId(keyOf(entries, 0)),
        mealPlanMealDropId(keyOf(entries, 1)),
      ),
    ).toBeNull();
  });

  test('a member dropped on another meal entry moves between meals', () => {
    const active = mealPlanMemberDragId(keyOf(entries, 0), 'r-1');
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        active,
        mealPlanMealDropId(keyOf(entries, 1)),
      ),
    ).toEqual({
      kind: 'memberMove',
      sourceEntryClientKey: keyOf(entries, 0),
      targetEntryClientKey: keyOf(entries, 1),
      recipeId: 'r-1',
    });
    // The entry drop id of a meal entry resolves the same way.
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        active,
        mealPlanEntryDragId(keyOf(entries, 1)),
      ),
    ).toEqual({
      kind: 'memberMove',
      sourceEntryClientKey: keyOf(entries, 0),
      targetEntryClientKey: keyOf(entries, 1),
      recipeId: 'r-1',
    });
  });

  test('a member dropped on a day wraps onto that day', () => {
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        mealPlanMemberDragId(keyOf(entries, 0), 'r-1'),
        mealPlanDayDropId('2026-10-21'),
      ),
    ).toEqual({
      kind: 'memberToDay',
      sourceEntryClientKey: keyOf(entries, 0),
      recipeId: 'r-1',
      day: '2026-10-21',
    });
  });

  test('a member dropped on its own meal or a recipe entry is a no-op', () => {
    const active = mealPlanMemberDragId(keyOf(entries, 0), 'r-1');
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        active,
        mealPlanMealDropId(keyOf(entries, 0)),
      ),
    ).toBeNull();
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        active,
        mealPlanEntryDragId(keyOf(entries, 2)),
      ),
    ).toBeNull();
  });

  test('no drop target or foreign ids resolve to null', () => {
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        mealPlanEntryDragId(keyOf(entries, 0)),
        null,
      ),
    ).toBeNull();
    expect(
      mealPlanDragOutcomeForDragIds(entries, 'bogus', 'also-bogus'),
    ).toBeNull();
  });
});

describe('mealPlanEntryEditForDrop unknown entry target (#779 coverage)', () => {
  test('a drop on an entry key that is not in the plan resolves to null', () => {
    const list = [mealEntry('a'), recipeEntry('b')];
    expect(
      mealPlanEntryEditForDrop(list, keyOf(list, 1), {
        kind: 'entry',
        clientKey: 'recipe:missing@2026-10-19',
      }),
    ).toBeNull();
    // Same through the raw drag-id path.
    expect(
      mealPlanEntryEditForDragIds(
        list,
        mealPlanEntryDragId(keyOf(list, 1)),
        mealPlanEntryDragId('recipe:missing@2026-10-19'),
      ),
    ).toBeNull();
  });
});

describe('mealPlanDragOutcomeForDragIds unresolved drags (#779 coverage)', () => {
  const entries = [
    mealEntry('a'),
    mealEntry('b', {day: '2026-10-20'}),
    recipeEntry('c', {day: '2026-10-20'}),
  ];

  test('a member drag from an unknown source entry resolves to null', () => {
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        mealPlanMemberDragId('meal:missing@2026-10-19', 'r-1'),
        mealPlanDayDropId('2026-10-21'),
      ),
    ).toBeNull();
  });

  test('a member drag whose source entry is a recipe, not a meal, resolves to null', () => {
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        mealPlanMemberDragId(keyOf(entries, 2), 'r-1'),
        mealPlanDayDropId('2026-10-21'),
      ),
    ).toBeNull();
  });

  test('a foreign active id with a valid drop target resolves to null', () => {
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        'bogus-drag-id',
        mealPlanDayDropId('2026-10-21'),
      ),
    ).toBeNull();
  });

  test('an entry dropped on itself produces no plan edit', () => {
    expect(
      mealPlanDragOutcomeForDragIds(
        entries,
        mealPlanEntryDragId(keyOf(entries, 2)),
        mealPlanEntryDragId(keyOf(entries, 2)),
      ),
    ).toBeNull();
  });
});
