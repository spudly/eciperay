import type {
  MealDetail,
  MealPlanDetail,
  MealPlanEntry,
  MealPlanInput,
  MealInput,
} from '@eciperay/types';

import {
  captureMealPlanDragUndo,
  saveMealPlanDragUndo,
} from './mealPlanDragUndo.js';
import {mealPlanEntryClientKey} from './mealPlanInlineEdits.js';
import {captureMealPlanUndo, saveMealPlanUndo} from './mealPlanUndo.js';

const entryAt = <T,>(items: readonly T[], index: number): T => {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`expected an entry at index ${index}`);
  }
  return item;
};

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

describe('captureMealPlanUndo', () => {
  test('a delete captures the exact prior entries and names the entry', () => {
    const base = plan([mealEntry('a'), recipeEntry('b')]);
    const undo = captureMealPlanUndo(base, {
      type: 'delete',
      clientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
    });
    expect(undo?.message).toBe('Deleted “Recipe b”');
    expect(undo?.entries).toEqual(base.entries);
    // The snapshot is its own array: later edits to the plan's
    // entry list cannot leak into it.
    expect(undo?.entries).not.toBe(base.entries);
  });

  test('a drag move (moveEntry) captures the prior entries and names the move', () => {
    const base = plan([recipeEntry('a'), recipeEntry('b')]);
    const undo = captureMealPlanUndo(base, {
      type: 'moveEntry',
      clientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
      targetDay: '2026-10-20',
    });
    expect(undo?.message).toBe('Moved “Recipe a”');
    expect(undo?.entries.map(entry => entry.id)).toEqual(['a', 'b']);
  });

  test('other plan edits capture no undo', () => {
    const base = plan([recipeEntry('a')]);
    const key = mealPlanEntryClientKey(entryAt(base.entries, 0));
    expect(
      captureMealPlanUndo(base, {type: 'setQuantity', clientKey: key, quantity: 2}),
    ).toBeNull();
    expect(
      captureMealPlanUndo(base, {
        type: 'setRecipeServings',
        clientKey: key,
        servingsToCook: 2,
        servingsToEat: 2,
      }),
    ).toBeNull();
    expect(
      captureMealPlanUndo(base, {type: 'add', entry: mealEntry('new')}),
    ).toBeNull();
    expect(
      captureMealPlanUndo(base, {type: 'moveToDay', clientKey: key, day: null}),
    ).toBeNull();
  });

  test('an edit for an unknown entry captures no undo', () => {
    const base = plan([recipeEntry('a')]);
    expect(
      captureMealPlanUndo(base, {type: 'delete', clientKey: 'recipe:nope@'}),
    ).toBeNull();
  });

  test('a second capture replaces the pending undo snapshot', () => {
    const first = plan([recipeEntry('a'), recipeEntry('b')]);
    const firstUndo = captureMealPlanUndo(first, {
      type: 'delete',
      clientKey: mealPlanEntryClientKey(entryAt(first.entries, 0)),
    });
    // The delete landed; a second mutation (a drag of the
    // remaining entry) captures from the NEW plan, and the host
    // keeps only this latest capture.
    const second = plan([recipeEntry('b')]);
    const secondUndo = captureMealPlanUndo(second, {
      type: 'moveEntry',
      clientKey: mealPlanEntryClientKey(entryAt(second.entries, 0)),
      targetDay: '2026-10-21',
    });
    expect(firstUndo?.entries.map(entry => entry.id)).toEqual(['a', 'b']);
    expect(secondUndo?.entries.map(entry => entry.id)).toEqual(['b']);
    expect(secondUndo?.message).toBe('Moved “Recipe b”');
  });
});

const mealDetail = (
  id: string,
  members: {recipeId: string; title: string}[],
  overrides: Partial<MealDetail> = {},
): MealDetail => ({
  id,
  userId: 'user-1',
  title: `Meal ${id}`,
  notes: null,
  memberCount: members.length,
  recipeCount: members.length,
  nutrition: null,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-02T00:00:00.000Z',
  members: members.map((member, index) => ({
    recipeId: member.recipeId,
    sortOrder: index,
    servingsToCook: 4,
    servingsToEat: 4,
    title: member.title,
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
  ...overrides,
});

describe('captureMealPlanDragUndo (#931)', () => {
  test('recipeEntryToMeal captures the entries, the target meal snapshot, and names the entry', () => {
    const base = plan([mealEntry('a'), recipeEntry('b')]);
    const target = mealDetail('m-a', [{recipeId: 'r-x', title: 'Existing'}]);
    const undo = captureMealPlanDragUndo({
      plan: base,
      outcome: {
        kind: 'recipeEntryToMeal',
        entryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
        mealEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
      },
      meals: [target],
    });
    expect(undo?.message).toBe('Moved “Recipe b”');
    expect(undo?.entries).toEqual(base.entries);
    expect(undo?.restorePlanEntries).toBeUndefined();
    expect(undo?.meals?.map(meal => meal.id)).toEqual(['m-a']);
    // The snapshot is a copy: mutating the source meal's member
    // list afterwards cannot leak into it.
    expect(undo?.meals?.[0]).not.toBe(target);
    expect(undo?.meals?.[0]?.members).not.toBe(target.members);
  });

  test('memberMove captures source then target snapshots and skips the plan restore', () => {
    const base = plan([mealEntry('a'), mealEntry('b', {day: '2026-10-20'})]);
    const source = mealDetail('m-a', [{recipeId: 'r-1', title: 'Soup'}]);
    const target = mealDetail('m-b', []);
    const undo = captureMealPlanDragUndo({
      plan: base,
      outcome: {
        kind: 'memberMove',
        sourceEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
        targetEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
        recipeId: 'r-1',
      },
      meals: [source, target],
    });
    expect(undo?.message).toBe('Moved “Soup”');
    expect(undo?.meals?.map(meal => meal.id)).toEqual(['m-a', 'm-b']);
    expect(undo?.restorePlanEntries).toBe(false);
  });

  test('memberToDay captures the source snapshot and the created meal id', () => {
    const base = plan([mealEntry('a')]);
    const source = mealDetail('m-a', [{recipeId: 'r-1', title: 'Soup'}]);
    const undo = captureMealPlanDragUndo({
      plan: base,
      outcome: {
        kind: 'memberToDay',
        sourceEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
        recipeId: 'r-1',
        day: '2026-10-21',
      },
      meals: [source],
      createdMealId: 'm-created',
    });
    expect(undo?.message).toBe('Moved “Soup”');
    expect(undo?.meals?.map(meal => meal.id)).toEqual(['m-a']);
    expect(undo?.createdMealId).toBe('m-created');
  });

  test('a drag whose entry keys resolve to the wrong entry types captures no undo', () => {
    const base = plan([mealEntry('a'), recipeEntry('b')]);
    const meals = [
      mealDetail('m-a', [{recipeId: 'r-1', title: 'Soup'}]),
      mealDetail('m-b', []),
    ];
    // recipeEntryToMeal with the meal entry key as the dragged entry.
    expect(
      captureMealPlanDragUndo({
        plan: base,
        outcome: {
          kind: 'recipeEntryToMeal',
          entryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
          mealEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
        },
        meals,
      }),
    ).toBeNull();
    // memberMove onto a recipe entry (not a meal entry).
    expect(
      captureMealPlanDragUndo({
        plan: base,
        outcome: {
          kind: 'memberMove',
          sourceEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
          targetEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
          recipeId: 'r-1',
        },
        meals,
      }),
    ).toBeNull();
    // memberToDay from a recipe entry (not a meal entry).
    expect(
      captureMealPlanDragUndo({
        plan: base,
        outcome: {
          kind: 'memberToDay',
          sourceEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
          recipeId: 'r-1',
          day: '2026-10-21',
        },
        meals,
        createdMealId: 'm-created',
      }),
    ).toBeNull();
  });

  test('a memberMove whose target snapshot or member is missing captures no undo', () => {
    const base = plan([mealEntry('a'), mealEntry('b', {day: '2026-10-20'})]);
    const outcome = {
      kind: 'memberMove' as const,
      sourceEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
      targetEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
      recipeId: 'r-1',
    };
    // Only the source snapshot is present.
    expect(
      captureMealPlanDragUndo({
        plan: base,
        outcome,
        meals: [mealDetail('m-a', [{recipeId: 'r-1', title: 'Soup'}])],
      }),
    ).toBeNull();
    // Both snapshots present, but the recipe is not a source member.
    expect(
      captureMealPlanDragUndo({
        plan: base,
        outcome,
        meals: [mealDetail('m-a', []), mealDetail('m-b', [])],
      }),
    ).toBeNull();
  });

  test('a drag whose meal, member, or created id cannot be found captures no undo', () => {
    const base = plan([mealEntry('a'), recipeEntry('b')]);
    const target = mealDetail('m-a', []);
    // No snapshot for the target meal.
    expect(
      captureMealPlanDragUndo({
        plan: base,
        outcome: {
          kind: 'recipeEntryToMeal',
          entryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
          mealEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
        },
        meals: [],
      }),
    ).toBeNull();
    // The moved recipe is not a member of the source meal.
    expect(
      captureMealPlanDragUndo({
        plan: base,
        outcome: {
          kind: 'memberToDay',
          sourceEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
          recipeId: 'r-missing',
          day: '2026-10-21',
        },
        meals: [target],
        createdMealId: 'm-created',
      }),
    ).toBeNull();
    // A wrap capture without the created meal id is incomplete.
    expect(
      captureMealPlanDragUndo({
        plan: base,
        outcome: {
          kind: 'memberToDay',
          sourceEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
          recipeId: 'r-x',
          day: '2026-10-21',
        },
        meals: [mealDetail('m-a', [{recipeId: 'r-x', title: 'Existing'}])],
      }),
    ).toBeNull();
  });
});

describe('saveMealPlanDragUndo (#931)', () => {
  test('recipeEntryToMeal: restores the plan entries, then the meal snapshot', async () => {
    const base = plan([mealEntry('a'), recipeEntry('b')]);
    const undo = captureMealPlanDragUndo({
      plan: base,
      outcome: {
        kind: 'recipeEntryToMeal',
        entryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
        mealEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
      },
      meals: [mealDetail('m-a', [{recipeId: 'r-x', title: 'Existing'}])],
    });
    if (!undo) {
      throw new Error('expected a drag undo capture');
    }
    const calls: string[] = [];
    const mealPuts: MealInput[] = [];
    const saved = await saveMealPlanDragUndo({
      plan: plan([mealEntry('a')]),
      undo,
      putPlan: (_id, input) => {
        calls.push('plan');
        expect(input.entries).toHaveLength(2);
        return Promise.resolve(base);
      },
      refetchPlan: () => Promise.resolve(base),
      putMeal: (id, input) => {
        calls.push(`meal:${id}`);
        mealPuts.push(input);
        return Promise.resolve(mealDetail('m-a', []));
      },
      refetchMeal: () => Promise.resolve(mealDetail('m-a', [])),
      deleteMeal: () => Promise.resolve(undefined),
    });
    expect(saved).toBe(base);
    expect(calls).toEqual(['plan', 'meal:m-a']);
    expect(entryAt(mealPuts, 0).recipes).toEqual([
      {recipeId: 'r-x', servingsToCook: 4, servingsToEat: 4},
    ]);
  });

  test('memberMove: restores source then target meals and never PUTs the plan', async () => {
    const base = plan([mealEntry('a'), mealEntry('b', {day: '2026-10-20'})]);
    const undo = captureMealPlanDragUndo({
      plan: base,
      outcome: {
        kind: 'memberMove',
        sourceEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
        targetEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 1)),
        recipeId: 'r-1',
      },
      meals: [
        mealDetail('m-a', [{recipeId: 'r-1', title: 'Soup'}]),
        mealDetail('m-b', []),
      ],
    });
    if (!undo) {
      throw new Error('expected a drag undo capture');
    }
    const calls: string[] = [];
    const mealPuts: {id: string; input: MealInput}[] = [];
    const saved = await saveMealPlanDragUndo({
      plan: base,
      undo,
      putPlan: () => {
        calls.push('plan');
        return Promise.resolve(base);
      },
      refetchPlan: () => Promise.resolve(base),
      putMeal: (id, input) => {
        calls.push(`meal:${id}`);
        mealPuts.push({id, input});
        return Promise.resolve(mealDetail(id, []));
      },
      refetchMeal: id => Promise.resolve(mealDetail(id, [])),
      deleteMeal: () => Promise.resolve(undefined),
    });
    expect(saved).toBeNull();
    expect(calls).toEqual(['meal:m-a', 'meal:m-b']);
    expect(entryAt(mealPuts, 0).input.recipes.map(r => r.recipeId)).toEqual([
      'r-1',
    ]);
    expect(entryAt(mealPuts, 1).input.recipes).toEqual([]);
  });

  test('memberToDay: restores plan and source meal, deletes the created meal last, and a 409 retries the snapshot on the fresh token', async () => {
    const base = plan([mealEntry('a')]);
    const undo = captureMealPlanDragUndo({
      plan: base,
      outcome: {
        kind: 'memberToDay',
        sourceEntryClientKey: mealPlanEntryClientKey(entryAt(base.entries, 0)),
        recipeId: 'r-1',
        day: '2026-10-21',
      },
      meals: [mealDetail('m-a', [{recipeId: 'r-1', title: 'Soup'}])],
      createdMealId: 'm-created',
    });
    if (!undo) {
      throw new Error('expected a drag undo capture');
    }
    const calls: string[] = [];
    const mealPuts: MealInput[] = [];
    let mealPutCalls = 0;
    await saveMealPlanDragUndo({
      plan: plan([mealEntry('a'), mealEntry('created', {mealId: 'm-created'})]),
      undo,
      putPlan: () => {
        calls.push('plan');
        return Promise.resolve(base);
      },
      refetchPlan: () => Promise.resolve(base),
      putMeal: (_id, input) => {
        mealPutCalls += 1;
        calls.push('meal');
        mealPuts.push(input);
        if (mealPutCalls === 1) {
          return Promise.reject(
            Object.assign(new Error('conflict'), {status: 409}),
          );
        }
        return Promise.resolve(mealDetail('m-a', []));
      },
      refetchMeal: () =>
        Promise.resolve(
          mealDetail('m-a', [], {updatedAt: '2026-10-05T00:00:00.000Z'}),
        ),
      deleteMeal: id => {
        calls.push(`delete:${id}`);
        return Promise.resolve(undefined);
      },
    });
    expect(calls).toEqual(['plan', 'meal', 'meal', 'delete:m-created']);
    // The retry carries the SNAPSHOT's recipes on the fresh
    // meal's concurrency token, not the post-drag contents.
    expect(entryAt(mealPuts, 1).recipes.map(r => r.recipeId)).toEqual(['r-1']);
    expect(entryAt(mealPuts, 1).expectedUpdatedAt).toBe(
      '2026-10-05T00:00:00.000Z',
    );
  });

  test('an undo carrying only a created meal id restores the plan and deletes the meal, with no meal PUTs', async () => {
    const base = plan([mealEntry('a')]);
    const calls: string[] = [];
    const saved = await saveMealPlanDragUndo({
      plan: base,
      undo: {
        entries: [...base.entries],
        message: 'Moved “Soup”',
        createdMealId: 'm-created',
      },
      putPlan: () => {
        calls.push('plan');
        return Promise.resolve(base);
      },
      refetchPlan: () => Promise.resolve(base),
      putMeal: id => {
        calls.push(`meal:${id}`);
        return Promise.resolve(mealDetail(id, []));
      },
      refetchMeal: id => Promise.resolve(mealDetail(id, [])),
      deleteMeal: id => {
        calls.push(`delete:${id}`);
        return Promise.resolve(undefined);
      },
    });
    expect(saved).toBe(base);
    expect(calls).toEqual(['plan', 'delete:m-created']);
  });
});

describe('saveMealPlanUndo', () => {
  test('restores the exact prior entries through the whole-plan PUT', async () => {
    const before = plan([mealEntry('a'), recipeEntry('b')]);
    const undo = captureMealPlanUndo(before, {
      type: 'delete',
      clientKey: mealPlanEntryClientKey(entryAt(before.entries, 1)),
    });
    if (!undo) {
      throw new Error('expected an undo capture');
    }
    // The plan as the host knows it after the delete landed:
    // one entry, a newer updatedAt.
    const after = plan([mealEntry('a')]);
    after.updatedAt = '2026-10-03T00:00:00.000Z';
    const puts: MealPlanInput[] = [];
    const saved = await saveMealPlanUndo({
      plan: after,
      undo,
      put: (_id, input) => {
        puts.push(input);
        return Promise.resolve(before);
      },
      refetch: () => Promise.resolve(after),
    });
    expect(saved).toBe(before);
    expect(puts).toHaveLength(1);
    expect(entryAt(puts, 0).expectedUpdatedAt).toBe('2026-10-03T00:00:00.000Z');
    expect(entryAt(puts, 0).entries).toEqual([
      {mealId: 'm-a', quantity: 1, day: '2026-10-19'},
      {
        recipeId: 'r-b',
        quantity: 1,
        servingsToCook: 4,
        servingsToEat: 4,
        day: '2026-10-19',
      },
    ]);
  });

  test('on 409 it refetches and PUTs the snapshot onto the fresh plan', async () => {
    const before = plan([recipeEntry('a'), recipeEntry('b')]);
    const undo = captureMealPlanUndo(before, {
      type: 'moveEntry',
      clientKey: mealPlanEntryClientKey(entryAt(before.entries, 0)),
      targetDay: '2026-10-20',
    });
    if (!undo) {
      throw new Error('expected an undo capture');
    }
    const fresh = plan([recipeEntry('a2', {recipeId: 'r-a'})]);
    fresh.updatedAt = '2026-10-04T00:00:00.000Z';
    const puts: MealPlanInput[] = [];
    let calls = 0;
    const saved = await saveMealPlanUndo({
      plan: before,
      undo,
      put: (_id, input) => {
        calls += 1;
        puts.push(input);
        if (calls === 1) {
          return Promise.reject(
            Object.assign(new Error('conflict'), {status: 409}),
          );
        }
        return Promise.resolve(fresh);
      },
      refetch: () => Promise.resolve(fresh),
    });
    expect(saved).toBe(fresh);
    expect(puts).toHaveLength(2);
    expect(entryAt(puts, 1).expectedUpdatedAt).toBe('2026-10-04T00:00:00.000Z');
    expect(
      entryAt(puts, 1).entries.map(entry =>
        'recipeId' in entry ? entry.recipeId : entry.mealId,
      ),
    ).toEqual(['r-a', 'r-b']);
  });

  test('a non-409 error propagates without a refetch', async () => {
    const before = plan([recipeEntry('a')]);
    const undo = captureMealPlanUndo(before, {
      type: 'delete',
      clientKey: mealPlanEntryClientKey(entryAt(before.entries, 0)),
    });
    if (!undo) {
      throw new Error('expected an undo capture');
    }
    let refetched = false;
    await expect(
      saveMealPlanUndo({
        plan: before,
        undo,
        put: () =>
          Promise.reject(Object.assign(new Error('boom'), {status: 500})),
        refetch: () => {
          refetched = true;
          return Promise.resolve(before);
        },
      }),
    ).rejects.toThrow('boom');
    expect(refetched).toBe(false);
  });
});
