import type {
  MealPlanDetail,
  MealPlanEntry,
  MealPlanInput,
} from '@eciperay/types';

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
