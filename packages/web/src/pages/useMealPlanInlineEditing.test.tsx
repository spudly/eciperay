import {act, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {vi} from 'vitest';

import type {MealPlanDetail, MealPlanEntry} from '@eciperay/types';

import {
  MEAL_ID,
  makeMealDetail,
  makeMealPlanDetail,
  makeMealSummary,
} from '../test/fixtures/meal.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {
  useMealPlanInlineEditing,
  type MealPlanInlineEditing,
} from './useMealPlanInlineEditing.js';

const API = 'http://localhost:8080';
const MEAL2_ID = '00000000-0000-4000-8000-000000000011';
const DAY1 = '2026-01-01';
const DAY2 = '2026-01-02';

const mealEntry = (
  overrides: Partial<Extract<MealPlanEntry, {type: 'meal'}>> = {},
): MealPlanEntry => ({
  type: 'meal',
  id: 'entry-meal-1',
  mealId: MEAL_ID,
  sortOrder: 0,
  quantity: 1,
  day: DAY1,
  title: 'Sunday Dinner',
  memberCount: 1,
  recipeCount: 1,
  nutrition: null,
  ...overrides,
});

const recipeEntry = (
  overrides: Partial<Extract<MealPlanEntry, {type: 'recipe'}>> = {},
): MealPlanEntry => ({
  type: 'recipe',
  id: 'entry-recipe-1',
  recipeId: 'recipe-uuid-2',
  sortOrder: 1,
  quantity: 1,
  day: DAY1,
  servingsToCook: 2,
  servingsToEat: 3,
  title: 'Side Salad',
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

const planWithEntries = (entries: MealPlanEntry[]): MealPlanDetail =>
  makeMealPlanDetail({entries});

type RecordedCall = {method: string; url: string; body: unknown};

/** Wire the meals / meal-plans endpoints, recording every write in order. */
const wireApi = (calls: RecordedCall[]) => {
  server.use(
    http.get(`${API}/api/meals/:id`, ({params}) =>
      // Only the primary meal carries the recipe-uuid-1 member;
      // other meals start empty (a member move's target must not
      // already contain the moved recipe).
      HttpResponse.json(
        String(params['id']) === MEAL_ID
          ? makeMealDetail({id: MEAL_ID})
          : makeMealDetail({id: String(params['id']), members: []}),
      ),
    ),
    http.put(`${API}/api/meals/:id`, async ({params, request}) => {
      const body = await request.json();
      calls.push({method: 'PUT meal', url: String(params['id']), body});
      return HttpResponse.json(makeMealDetail({id: String(params['id'])}));
    }),
    http.post(`${API}/api/meals`, async ({request}) => {
      const body = (await request.json()) as {title: string};
      calls.push({method: 'POST meal', url: '', body});
      return HttpResponse.json(
        makeMealDetail({id: 'meal-created-1', title: body.title}),
      );
    }),
    http.delete(`${API}/api/meals/:id`, ({params}) => {
      calls.push({method: 'DELETE meal', url: String(params['id']), body: null});
      return new HttpResponse(null, {status: 204});
    }),
    http.put(`${API}/api/meal-plans/:id`, async ({params, request}) => {
      const body = await request.json();
      calls.push({method: 'PUT plan', url: String(params['id']), body});
      return HttpResponse.json(makeMealPlanDetail());
    }),
  );
};

const renderHook = async (plan: MealPlanDetail) => {
  let captured: MealPlanInlineEditing | null = null;
  const Probe = () => {
    captured = useMealPlanInlineEditing(plan);
    return null;
  };
  await renderWithProviders(<Probe />);
  return {
    hook: () => {
      if (!captured) {
        throw new Error('hook did not render');
      }
      return captured;
    },
  };
};

const waitForMealDetails = async (hook: () => MealPlanInlineEditing) => {
  await waitFor(() => {
    expect(hook().mealDetailsByMealId.get(MEAL_ID)).toBeDefined();
  });
};

describe('useMealPlanInlineEditing', () => {
  test('exposes initial state: move days/entries derived from the plan', async () => {
    const {hook} = await renderHook(
      planWithEntries([
        mealEntry(),
        mealEntry({
          id: 'entry-meal-2',
          mealId: MEAL2_ID,
          day: DAY2,
          title: 'Second Dinner',
        }),
        recipeEntry({day: null}),
      ]),
    );
    expect(hook().editingError).toBeNull();
    expect(hook().focusedDayId).toBeNull();
    expect(hook().picker).toBeNull();
    expect(hook().isSaving).toBe(false);
    expect(hook().isMovePickerOpen).toBe(false);
    // The fixture plan spans 2026-01-01..2026-01-07.
    expect(hook().moveDays).toEqual([
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
      '2026-01-04',
      '2026-01-05',
      '2026-01-06',
      '2026-01-07',
    ]);
    expect(hook().moveEntries).toEqual([
      {
        clientKey: `meal:${MEAL_ID}@${DAY1}`,
        title: 'Sunday Dinner',
        day: DAY1,
      },
      {clientKey: `meal:${MEAL2_ID}@${DAY2}`, title: 'Second Dinner', day: DAY2},
      // An undated entry falls back to the first move day.
      {clientKey: 'recipe:recipe-uuid-2@', title: 'Side Salad', day: DAY1},
    ]);
    await waitForMealDetails(hook);
    expect(hook().mealDetailsByMealId.get(MEAL2_ID)?.title).toBe(
      'Sunday Dinner',
    );
  });

  test('a plan with no day anchor yields no move days and null move-entry days', async () => {
    const {hook} = await renderHook(
      makeMealPlanDetail({
        startsOn: null,
        endsOn: null,
        entries: [recipeEntry({day: null})],
      }),
    );
    expect(hook().moveDays).toEqual([]);
    expect(hook().moveEntries).toEqual([
      {clientKey: 'recipe:recipe-uuid-2@', title: 'Side Salad', day: null},
    ]);
  });

  test('adding a recipe whose option carries no servings defaults to 1', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handlers.onAddRecipeToDay({id: DAY1});
    });
    await act(async () => {
      hook().selectPickerOption({
        kind: 'recipe',
        id: 'recipe-uuid-7',
        title: 'Servingsless Soup',
      });
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(1);
    });
    const body = calls[0]!.body as {
      entries: {recipeId?: string; servingsToCook?: number; servingsToEat?: number}[];
    };
    expect(body.entries.at(-1)).toMatchObject({
      recipeId: 'recipe-uuid-7',
      servingsToCook: 1,
      servingsToEat: 1,
    });
  });

  test('focused day, move picker open/close, and picker close are plain state', async () => {
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handlers.onFocusedDayChange(DAY2);
    });
    expect(hook().focusedDayId).toBe(DAY2);
    await act(async () => {
      hook().handlers.onFocusedDayChange(null);
    });
    expect(hook().focusedDayId).toBeNull();
    await act(async () => {
      hook().openMovePicker();
    });
    expect(hook().isMovePickerOpen).toBe(true);
    await act(async () => {
      hook().closeMovePicker();
    });
    expect(hook().isMovePickerOpen).toBe(false);
    await act(async () => {
      hook().handlers.onAddMealToDay({id: DAY1});
    });
    expect(hook().picker).toEqual({kind: 'meal', day: DAY1});
    await act(async () => {
      hook().closePicker();
    });
    expect(hook().picker).toBeNull();
    // Selecting with no picker open is a no-op.
    await act(async () => {
      hook().selectPickerOption({kind: 'meal', id: MEAL_ID, title: 'X'});
    });
    expect(hook().picker).toBeNull();
  });

  test('plan edit handlers PUT the rebuilt plan (delete / quantity / servings)', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const plan = planWithEntries([mealEntry(), recipeEntry()]);
    const {hook} = await renderHook(plan);
    const mealDs = {
      id: `meal:${MEAL_ID}@${DAY1}`,
      kind: 'meal' as const,
      targetId: MEAL_ID,
      title: 'Sunday Dinner',
    };
    const recipeDs = {
      id: `recipe:recipe-uuid-2@${DAY1}`,
      kind: 'recipe' as const,
      targetId: 'recipe-uuid-2',
      title: 'Side Salad',
    };
    await act(async () => {
      hook().handlers.onEntryQuantityChange(mealDs, 3);
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(1);
    });
    expect(
      (calls[0]!.body as {entries: {quantity?: number}[]}).entries[0]?.quantity,
    ).toBe(3);
    await act(async () => {
      hook().handlers.onEntryServingsChange(recipeDs, {
        servingsToCook: 6,
        servingsToEat: 5,
      });
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(2);
    });
    await act(async () => {
      hook().handlers.onDeleteEntry(recipeDs);
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(3);
    });
    const lastBody = calls.at(-1)!.body as {entries: unknown[]};
    expect(lastBody.entries).toHaveLength(1);
    expect(hook().editingError).toBeNull();
  });

  test('a failing plan PUT surfaces the error message', async () => {
    server.use(
      http.put(`${API}/api/meal-plans/:id`, () =>
        HttpResponse.json({error: 'Plan exploded'}, {status: 500}),
      ),
    );
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handlers.onDeleteEntry({
        id: `meal:${MEAL_ID}@${DAY1}`,
        kind: 'meal',
        targetId: MEAL_ID,
        title: 'Sunday Dinner',
      });
    });
    await waitFor(() => {
      expect(hook().editingError).toBeTruthy();
    });
  });

  test('moveEntryToDay closes the picker and PUTs a moveEntry edit', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().openMovePicker();
    });
    await act(async () => {
      hook().moveEntryToDay(`meal:${MEAL_ID}@${DAY1}`, DAY2);
    });
    expect(hook().isMovePickerOpen).toBe(false);
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(1);
    });
    const body = calls[0]!.body as {entries: {day?: string | null}[]};
    expect(body.entries[0]?.day).toBe(DAY2);
  });

  test('member handlers edit the meal through the meals API; a member without targetId is ignored', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await waitForMealDetails(hook);
    const entry = {
      id: `meal:${MEAL_ID}@${DAY1}`,
      kind: 'meal' as const,
      targetId: MEAL_ID,
      title: 'Sunday Dinner',
    };
    await act(async () => {
      hook().handlers.onDeleteMember(entry, {id: 'm-x', title: 'Ghost'});
    });
    await act(async () => {
      hook().handlers.onMemberServingsChange(
        entry,
        {id: 'm-x', title: 'Ghost'},
        {servingsToCook: 1, servingsToEat: 1},
      );
    });
    expect(calls.filter(c => c.method === 'PUT meal')).toHaveLength(0);
    await act(async () => {
      hook().handlers.onMemberServingsChange(
        entry,
        {id: 'm-1', targetId: 'recipe-uuid-1', title: 'Test Recipe'},
        {servingsToCook: 8, servingsToEat: 7},
      );
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT meal')).toHaveLength(1);
    });
    const putBody = calls.find(c => c.method === 'PUT meal')!.body as {
      recipes: {recipeId: string; servingsToCook?: number; servingsToEat?: number}[];
    };
    expect(putBody.recipes).toEqual([
      {recipeId: 'recipe-uuid-1', servingsToCook: 8, servingsToEat: 7},
    ]);
    await act(async () => {
      hook().handlers.onDeleteMember(entry, {
        id: 'm-1',
        targetId: 'recipe-uuid-1',
        title: 'Test Recipe',
      });
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT meal')).toHaveLength(2);
    });
    const lastPut = calls.filter(c => c.method === 'PUT meal').at(-1)!
      .body as {recipes: unknown[]};
    expect(lastPut.recipes).toEqual([]);
  });

  test('a member edit before the meal detail loads surfaces "still loading"', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    // The detail query fails, so the meal never lands in
    // mealDetailsByMealId and the mutation cannot build its input.
    server.use(
      http.get(`${API}/api/meals/:id`, () =>
        HttpResponse.json({error: 'Meal gone'}, {status: 500}),
      ),
    );
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handlers.onDeleteMember(
        {
          id: `meal:${MEAL_ID}@${DAY1}`,
          kind: 'meal',
          targetId: MEAL_ID,
          title: 'Sunday Dinner',
        },
        {id: 'm-1', targetId: 'recipe-uuid-1', title: 'Test Recipe'},
      );
    });
    await waitFor(() => {
      expect(hook().editingError).toBe('Meal is still loading');
    });
    expect(calls.filter(c => c.method === 'PUT meal')).toHaveLength(0);
  });

  test('meal picker lists meals, filters by search text, and adding PUTs the entry', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    server.use(
      http.get(`${API}/api/meals`, () =>
        HttpResponse.json([
          makeMealSummary(),
          makeMealSummary({id: MEAL2_ID, title: 'Second Dinner'}),
        ]),
      ),
    );
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handlers.onAddMealToDay({id: DAY2});
    });
    await waitFor(() => {
      expect(hook().pickerOptions.map(o => o.title)).toEqual([
        'Sunday Dinner',
        'Second Dinner',
      ]);
    });
    await act(async () => {
      hook().setSearchText('second');
    });
    expect(hook().pickerOptions.map(o => o.title)).toEqual(['Second Dinner']);
    await act(async () => {
      hook().selectPickerOption({
        kind: 'meal',
        id: MEAL2_ID,
        title: 'Second Dinner',
      });
    });
    expect(hook().picker).toBeNull();
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(1);
    });
    const body = calls[0]!.body as {
      entries: {mealId?: string; day?: string | null}[];
    };
    expect(body.entries.at(-1)).toMatchObject({mealId: MEAL2_ID, day: DAY2});
  });

  test('recipe picker searches after the debounce and adding PUTs a recipe entry at recipe servings', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handlers.onAddRecipeToDay({id: DAY2});
    });
    expect(hook().pickerOptions).toEqual([]);
    await act(async () => {
      hook().setSearchText('Test');
    });
    await waitFor(
      () => {
        expect(hook().pickerOptions).toEqual([
          {kind: 'recipe', id: 'recipe-uuid-1', title: 'Test Recipe', servings: 4},
        ]);
      },
      {timeout: 3000},
    );
    await act(async () => {
      hook().selectPickerOption({
        kind: 'recipe',
        id: 'recipe-uuid-1',
        title: 'Test Recipe',
        servings: 4,
      });
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(1);
    });
    const body = calls[0]!.body as {
      entries: {recipeId?: string; servingsToCook?: number; day?: string | null}[];
    };
    expect(body.entries.at(-1)).toMatchObject({
      recipeId: 'recipe-uuid-1',
      servingsToCook: 4,
      servingsToEat: 4,
      day: DAY2,
    });
  });

  test('recipe-to-meal picker adds the searched recipe to the meal', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await waitForMealDetails(hook);
    await act(async () => {
      hook().handlers.onAddRecipeToMeal({
        id: `meal:${MEAL_ID}@${DAY1}`,
        kind: 'meal',
        targetId: MEAL_ID,
        title: 'Sunday Dinner',
      });
    });
    expect(hook().picker).toEqual({
      kind: 'recipeToMeal',
      mealId: MEAL_ID,
      mealTitle: 'Sunday Dinner',
    });
    await act(async () => {
      hook().setSearchText('Test');
    });
    await waitFor(
      () => {
        expect(hook().pickerOptions).toHaveLength(1);
      },
      {timeout: 3000},
    );
    await act(async () => {
      hook().selectPickerOption({
        kind: 'recipe',
        id: 'recipe-uuid-9',
        title: 'New Recipe',
      });
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT meal')).toHaveLength(1);
    });
    const putBody = calls.find(c => c.method === 'PUT meal')!.body as {
      recipes: {recipeId: string; servingsToCook?: number}[];
    };
    // No servings on the option: defaults to 1.
    expect(putBody.recipes.at(-1)).toEqual({
      recipeId: 'recipe-uuid-9',
      servingsToCook: 1,
      servingsToEat: 1,
    });
  });

  test('dragging an entry onto a day runs the plan edit; unknown drags are no-ops', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    await act(async () => {
      hook().handleDragEnd('bogus', 'also-bogus');
    });
    await act(async () => {
      hook().handleDragEnd(`entry:recipe:recipe-uuid-2@${DAY1}`, null);
    });
    expect(calls).toHaveLength(0);
    await act(async () => {
      hook().handleDragEnd(
        `entry:recipe:recipe-uuid-2@${DAY1}`,
        `day:${DAY2}`,
      );
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(1);
    });
    const body = calls[0]!.body as {entries: {day?: string | null}[]};
    expect(body.entries.map(e => e.day)).toEqual([DAY1, DAY2]);
  });

  test('dragging a recipe entry onto a meal entry joins the meal, then deletes the plan entry', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    await act(async () => {
      hook().handleDragEnd(
        `entry:recipe:recipe-uuid-2@${DAY1}`,
        `meal:meal:${MEAL_ID}@${DAY1}`,
      );
    });
    await waitFor(() => {
      expect(calls.map(c => c.method)).toEqual(['PUT meal', 'PUT plan']);
    });
    const mealPut = calls[0]!.body as {
      recipes: {recipeId: string; servingsToCook?: number; servingsToEat?: number}[];
    };
    expect(mealPut.recipes.at(-1)).toEqual({
      recipeId: 'recipe-uuid-2',
      servingsToCook: 2,
      servingsToEat: 3,
    });
    const planPut = calls[1]!.body as {entries: unknown[]};
    expect(planPut.entries).toHaveLength(1);
  });

  test('dragging a member onto another meal moves it destination-first', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([
        mealEntry(),
        mealEntry({id: 'entry-meal-2', mealId: MEAL2_ID, day: DAY2}),
      ]),
    );
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-uuid-1`,
        `meal:meal:${MEAL2_ID}@${DAY2}`,
      );
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT meal')).toHaveLength(2);
    });
    const [first, second] = calls.filter(c => c.method === 'PUT meal');
    expect(first!.url).toBe(MEAL2_ID);
    expect(second!.url).toBe(MEAL_ID);
    expect(
      (first!.body as {recipes: {recipeId: string}[]}).recipes.map(
        r => r.recipeId,
      ),
    ).toContain('recipe-uuid-1');
    expect(
      (second!.body as {recipes: unknown[]}).recipes,
    ).toEqual([]);
  });

  test('dragging a member whose recipe is not in the source meal writes nothing', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([
        mealEntry(),
        mealEntry({id: 'entry-meal-2', mealId: MEAL2_ID, day: DAY2}),
      ]),
    );
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-unknown`,
        `meal:meal:${MEAL2_ID}@${DAY2}`,
      );
    });
    // Give the drag mutation time to settle.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(calls.filter(c => c.method === 'PUT meal')).toHaveLength(0);
    expect(hook().editingError).toBeNull();
  });

  test('dragging a member onto a day wraps it in a created meal, adds it to the plan, then removes it from the source', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-uuid-1`,
        'day:2026-01-03',
      );
    });
    await waitFor(() => {
      expect(calls.map(c => c.method)).toEqual([
        'POST meal',
        'PUT plan',
        'PUT meal',
      ]);
    });
    const planPut = calls[1]!.body as {
      entries: {mealId?: string; day?: string | null}[];
    };
    expect(planPut.entries.at(-1)).toMatchObject({
      mealId: 'meal-created-1',
      day: '2026-01-03',
    });
    const sourcePut = calls[2]!.body as {recipes: unknown[]};
    expect(sourcePut.recipes).toEqual([]);
  });

  test('a 409 on the member-to-day plan PUT rebases the add onto the refetched plan', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    let planPuts = 0;
    server.use(
      http.put(`${API}/api/meal-plans/:id`, async ({request}) => {
        planPuts += 1;
        const body = await request.json();
        calls.push({method: 'PUT plan', url: '', body});
        if (planPuts === 1) {
          return HttpResponse.json({error: 'Conflict'}, {status: 409});
        }
        return HttpResponse.json(makeMealPlanDetail());
      }),
      http.get(`${API}/api/meal-plans/:id`, () =>
        HttpResponse.json(planWithEntries([mealEntry()])),
      ),
    );
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-uuid-1`,
        'day:2026-01-03',
      );
    });
    await waitFor(() => {
      expect(planPuts).toBe(2);
      expect(calls.map(c => c.method)).toEqual([
        'POST meal',
        'PUT plan',
        'PUT plan',
        'PUT meal',
      ]);
    });
  });

  test('dragging an unknown member onto a day writes nothing', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-unknown`,
        'day:2026-01-03',
      );
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(calls).toHaveLength(0);
  });

  test('a 409 on the plan PUT refetches the plan and rebases the same edit', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    let planPuts = 0;
    server.use(
      http.put(`${API}/api/meal-plans/:id`, async ({request}) => {
        planPuts += 1;
        const body = await request.json();
        calls.push({method: 'PUT plan', url: '', body});
        if (planPuts === 1) {
          return HttpResponse.json({error: 'Conflict'}, {status: 409});
        }
        return HttpResponse.json(makeMealPlanDetail());
      }),
      // The refetch returns the plan with the entry still present,
      // so the rebased delete has something to delete.
      http.get(`${API}/api/meal-plans/:id`, () =>
        HttpResponse.json(planWithEntries([mealEntry(), recipeEntry()])),
      ),
    );
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    await act(async () => {
      hook().handlers.onDeleteEntry({
        id: `recipe:recipe-uuid-2@${DAY1}`,
        kind: 'recipe',
        targetId: 'recipe-uuid-2',
        title: 'Side Salad',
      });
    });
    await waitFor(() => {
      expect(planPuts).toBe(2);
    });
    const rebased = calls.filter(c => c.method === 'PUT plan').at(-1)!
      .body as {entries: unknown[]};
    expect(rebased.entries).toHaveLength(1);
    expect(hook().editingError).toBeNull();
  });

  test('a 409 on the meal PUT refetches the meal and retries the member edit', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    let mealPuts = 0;
    server.use(
      http.put(`${API}/api/meals/:id`, async ({params, request}) => {
        mealPuts += 1;
        const body = await request.json();
        calls.push({
          method: 'PUT meal',
          url: String(params['id']),
          body,
        });
        if (mealPuts === 1) {
          return HttpResponse.json({error: 'Conflict'}, {status: 409});
        }
        return HttpResponse.json(makeMealDetail({id: String(params['id'])}));
      }),
    );
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await waitForMealDetails(hook);
    await act(async () => {
      hook().handlers.onDeleteMember(
        {
          id: `meal:${MEAL_ID}@${DAY1}`,
          kind: 'meal',
          targetId: MEAL_ID,
          title: 'Sunday Dinner',
        },
        {id: 'm-1', targetId: 'recipe-uuid-1', title: 'Test Recipe'},
      );
    });
    await waitFor(() => {
      expect(mealPuts).toBe(2);
    });
    const retried = calls.filter(c => c.method === 'PUT meal').at(-1)!
      .body as {recipes: unknown[]};
    expect(retried.recipes).toEqual([]);
  });

  test('a 409 during a recipe-entry-to-meal drag rebases both writes', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    let mealPuts = 0;
    let planPuts = 0;
    server.use(
      http.put(`${API}/api/meals/:id`, async ({params, request}) => {
        mealPuts += 1;
        const body = await request.json();
        calls.push({method: 'PUT meal', url: String(params['id']), body});
        if (mealPuts === 1) {
          return HttpResponse.json({error: 'Conflict'}, {status: 409});
        }
        return HttpResponse.json(makeMealDetail({id: String(params['id'])}));
      }),
      http.put(`${API}/api/meal-plans/:id`, async ({request}) => {
        planPuts += 1;
        const body = await request.json();
        calls.push({method: 'PUT plan', url: '', body});
        if (planPuts === 1) {
          return HttpResponse.json({error: 'Conflict'}, {status: 409});
        }
        return HttpResponse.json(makeMealPlanDetail());
      }),
      http.get(`${API}/api/meal-plans/:id`, () =>
        HttpResponse.json(planWithEntries([mealEntry(), recipeEntry()])),
      ),
    );
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    await act(async () => {
      hook().handleDragEnd(
        `entry:recipe:recipe-uuid-2@${DAY1}`,
        `meal:meal:${MEAL_ID}@${DAY1}`,
      );
    });
    await waitFor(() => {
      expect(mealPuts).toBe(2);
      expect(planPuts).toBe(2);
    });
    expect(hook().editingError).toBeNull();
  });

  test('adding a meal option that is not in the loaded meals list defaults its counts to 0', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handlers.onAddMealToDay({id: DAY2});
    });
    await act(async () => {
      hook().selectPickerOption({
        kind: 'meal',
        id: 'meal-not-loaded',
        title: 'Ghost Meal',
      });
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(1);
    });
    const body = calls[0]!.body as {
      entries: {mealId?: string; day?: string | null}[];
    };
    // The whole-plan input drops detail-only fields (title, counts);
    // the added entry is the ghost meal on the picker's day, built
    // from an option with no loaded meal behind it (counts default
    // to 0 in the detail the host constructed for the edit).
    expect(body.entries.at(-1)).toMatchObject({
      mealId: 'meal-not-loaded',
      day: DAY2,
    });
    expect(hook().picker).toBeNull();
  });

  test('selecting an option whose kind does not match the picker only closes the picker', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handlers.onAddMealToDay({id: DAY2});
    });
    await act(async () => {
      hook().selectPickerOption({
        kind: 'recipe',
        id: 'recipe-uuid-9',
        title: 'Mismatched Recipe',
      });
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(calls).toHaveLength(0);
    expect(hook().picker).toBeNull();
  });

  test('a drag whose entries vanish from the plan before the mutation runs writes nothing', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const plan = planWithEntries([mealEntry(), recipeEntry()]);
    const {hook} = await renderHook(plan);
    // Recipe-entry-onto-meal drag: the outcome is resolved from the
    // plan as rendered, then the plan's entries are replaced (a
    // refetch landing in between) before the async mutation body
    // re-reads them — its guard must drop the write, not crash.
    await act(async () => {
      hook().handleDragEnd(
        `entry:recipe:recipe-uuid-2@${DAY1}`,
        `meal:meal:${MEAL_ID}@${DAY1}`,
      );
      plan.entries = [];
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(calls).toHaveLength(0);
    expect(hook().editingError).toBeNull();
  });

  test('a member move whose entries vanish from the plan before the mutation runs writes nothing', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const plan = planWithEntries([
      mealEntry(),
      mealEntry({id: 'entry-meal-2', mealId: MEAL2_ID, day: DAY2}),
    ]);
    const {hook} = await renderHook(plan);
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-uuid-1`,
        `meal:meal:${MEAL2_ID}@${DAY2}`,
      );
      plan.entries = [];
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(calls).toHaveLength(0);
    expect(hook().editingError).toBeNull();
  });

  test('a member-to-day drag whose source entry vanishes before the mutation runs writes nothing', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const plan = planWithEntries([mealEntry()]);
    const {hook} = await renderHook(plan);
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-uuid-1`,
        'day:2026-01-03',
      );
      plan.entries = [];
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(calls).toHaveLength(0);
    expect(hook().editingError).toBeNull();
  });

  test('undo (#777): a delete offers a pending undo, Undo restores the prior entries, and dismiss clears a later one', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    const mealDs = {
      id: `meal:${MEAL_ID}@${DAY1}`,
      kind: 'meal' as const,
      targetId: MEAL_ID,
      title: 'Sunday Dinner',
    };
    const recipeDs = {
      id: `recipe:recipe-uuid-2@${DAY1}`,
      kind: 'recipe' as const,
      targetId: 'recipe-uuid-2',
      title: 'Side Salad',
    };
    expect(hook().pendingUndo).toBeNull();
    // Undo with nothing pending is a no-op.
    await act(async () => {
      hook().undoLastEdit();
    });
    expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(0);
    await act(async () => {
      hook().handlers.onDeleteEntry(recipeDs);
    });
    await waitFor(() => {
      expect(hook().pendingUndo?.message).toBe('Deleted “Side Salad”');
    });
    expect(hook().pendingUndo?.entries.map(entry => entry.id)).toEqual([
      'entry-meal-1',
      'entry-recipe-1',
    ]);
    await act(async () => {
      hook().undoLastEdit();
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(2);
    });
    // The undo PUT restores the deleted entry in its prior place.
    const undoBody = calls.filter(c => c.method === 'PUT plan').at(-1)!
      .body as {entries: unknown[]};
    expect(undoBody.entries).toHaveLength(2);
    await waitFor(() => {
      expect(hook().pendingUndo).toBeNull();
    });
    // A move offers an undo, a second mutation replaces it, and
    // dismiss clears it.
    await act(async () => {
      hook().moveEntryToDay(`meal:${MEAL_ID}@${DAY1}`, DAY2);
    });
    await waitFor(() => {
      expect(hook().pendingUndo?.message).toBe('Moved “Sunday Dinner”');
    });
    await act(async () => {
      hook().handlers.onDeleteEntry(mealDs);
    });
    await waitFor(() => {
      expect(hook().pendingUndo?.message).toBe('Deleted “Sunday Dinner”');
    });
    await act(async () => {
      hook().dismissUndo();
    });
    expect(hook().pendingUndo).toBeNull();
  });

  test('undo (#777): a non-undoable edit clears a pending undo instead of leaving it stale', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    await act(async () => {
      hook().handlers.onDeleteEntry({
        id: `recipe:recipe-uuid-2@${DAY1}`,
        kind: 'recipe',
        targetId: 'recipe-uuid-2',
        title: 'Side Salad',
      });
    });
    await waitFor(() => {
      expect(hook().pendingUndo).not.toBeNull();
    });
    await act(async () => {
      hook().handlers.onEntryQuantityChange(
        {
          id: `meal:${MEAL_ID}@${DAY1}`,
          kind: 'meal',
          targetId: MEAL_ID,
          title: 'Sunday Dinner',
        },
        3,
      );
    });
    await waitFor(() => {
      expect(hook().pendingUndo).toBeNull();
    });
  });

  test('undo (#777): a 409 on the undo restore refetches the plan and retries the restore', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    let planPuts = 0;
    server.use(
      http.put(`${API}/api/meal-plans/:id`, async ({request}) => {
        planPuts += 1;
        const body = await request.json();
        calls.push({method: 'PUT plan', url: '', body});
        if (planPuts === 2) {
          return HttpResponse.json({error: 'Conflict'}, {status: 409});
        }
        return HttpResponse.json(makeMealPlanDetail());
      }),
      http.get(`${API}/api/meal-plans/:id`, () =>
        HttpResponse.json(planWithEntries([mealEntry(), recipeEntry()])),
      ),
    );
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    await act(async () => {
      hook().handlers.onDeleteEntry({
        id: `recipe:recipe-uuid-2@${DAY1}`,
        kind: 'recipe',
        targetId: 'recipe-uuid-2',
        title: 'Side Salad',
      });
    });
    await waitFor(() => {
      expect(hook().pendingUndo).not.toBeNull();
    });
    await act(async () => {
      hook().undoLastEdit();
    });
    await waitFor(() => {
      expect(planPuts).toBe(3);
    });
    await waitFor(() => {
      expect(hook().pendingUndo).toBeNull();
    });
    expect(hook().editingError).toBeNull();
  });

  test('undo (#777): a failed undo restore surfaces the error and keeps the pending undo', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    let planPuts = 0;
    server.use(
      http.put(`${API}/api/meal-plans/:id`, async ({request}) => {
        planPuts += 1;
        const body = await request.json();
        calls.push({method: 'PUT plan', url: '', body});
        if (planPuts > 1) {
          return HttpResponse.json({error: 'Undo exploded'}, {status: 500});
        }
        return HttpResponse.json(makeMealPlanDetail());
      }),
    );
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    await act(async () => {
      hook().handlers.onDeleteEntry({
        id: `recipe:recipe-uuid-2@${DAY1}`,
        kind: 'recipe',
        targetId: 'recipe-uuid-2',
        title: 'Side Salad',
      });
    });
    await waitFor(() => {
      expect(hook().pendingUndo).not.toBeNull();
    });
    await act(async () => {
      hook().undoLastEdit();
    });
    await waitFor(() => {
      expect(hook().editingError).toBeTruthy();
    });
    expect(hook().pendingUndo).not.toBeNull();
  });

  test(
    'undo (#777): a pending undo auto-dismisses after the snackbar window',
    async () => {
      const calls: RecordedCall[] = [];
      wireApi(calls);
      const {hook} = await renderHook(
        planWithEntries([mealEntry(), recipeEntry()]),
      );
      await act(async () => {
        hook().handlers.onDeleteEntry({
          id: `recipe:recipe-uuid-2@${DAY1}`,
          kind: 'recipe',
          targetId: 'recipe-uuid-2',
          title: 'Side Salad',
        });
      });
      await waitFor(() => {
        expect(hook().pendingUndo?.message).toBe('Deleted “Side Salad”');
      });
      await waitFor(
        () => {
          expect(hook().pendingUndo).toBeNull();
        },
        {timeout: 20000, interval: 250},
      );
    },
    30000,
  );

  test('undo (#930): a replacement undo with an identical message restarts the auto-dismiss timer', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    const setTimeoutSpy = vi.spyOn(global, 'setTimeout');
    const clearTimeoutSpy = vi.spyOn(global, 'clearTimeout');
    try {
      const autoDismissTimers = () =>
        setTimeoutSpy.mock.calls
          .map((call, index) => ({
            delay: call[1],
            result: setTimeoutSpy.mock.results[index]?.value as unknown,
          }))
          .filter(({delay}) => delay === 8000);
      await act(async () => {
        hook().moveEntryToDay(`meal:${MEAL_ID}@${DAY1}`, DAY2);
      });
      await waitFor(() => {
        expect(hook().pendingUndo?.message).toBe('Moved \u201cSunday Dinner\u201d');
      });
      expect(autoDismissTimers()).toHaveLength(1);
      const firstTimer = autoDismissTimers()[0]!.result;
      // Move the same entry again: the replacement undo's message
      // is identical, so a message-keyed effect would not re-run.
      await act(async () => {
        hook().moveEntryToDay(`meal:${MEAL_ID}@${DAY1}`, DAY1);
      });
      await waitFor(() => {
        expect(autoDismissTimers()).toHaveLength(2);
      });
      expect(clearTimeoutSpy).toHaveBeenCalledWith(firstTimer);
      expect(hook().pendingUndo?.message).toBe('Moved \u201cSunday Dinner\u201d');
    } finally {
      setTimeoutSpy.mockRestore();
      clearTimeoutSpy.mockRestore();
    }
  });

  test('undo (#931): a recipe-entry-to-meal drag offers an undo that restores the plan entry and the meal', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    await act(async () => {
      hook().handleDragEnd(
        `entry:recipe:recipe-uuid-2@${DAY1}`,
        `meal:meal:${MEAL_ID}@${DAY1}`,
      );
    });
    await waitFor(() => {
      expect(hook().pendingUndo?.message).toBe('Moved “Side Salad”');
    });
    expect(hook().pendingUndo?.entries.map(entry => entry.id)).toEqual([
      'entry-meal-1',
      'entry-recipe-1',
    ]);
    calls.length = 0;
    await act(async () => {
      hook().undoLastEdit();
    });
    await waitFor(() => {
      expect(calls.map(c => c.method)).toEqual(['PUT plan', 'PUT meal']);
    });
    const planPut = calls[0]!.body as {entries: unknown[]};
    expect(planPut.entries).toHaveLength(2);
    const mealPut = calls[1]!.body as {recipes: {recipeId: string}[]};
    // The pre-drag meal held only recipe-uuid-1.
    expect(mealPut.recipes.map(r => r.recipeId)).toEqual(['recipe-uuid-1']);
    await waitFor(() => {
      expect(hook().pendingUndo).toBeNull();
    });
  });

  test('undo (#931): a member-move drag offers an undo that moves the member back without a plan PUT', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([
        mealEntry(),
        mealEntry({id: 'entry-meal-2', mealId: MEAL2_ID, day: DAY2}),
      ]),
    );
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-uuid-1`,
        `meal:meal:${MEAL2_ID}@${DAY2}`,
      );
    });
    await waitFor(() => {
      expect(hook().pendingUndo?.message).toBe('Moved “Test Recipe”');
    });
    calls.length = 0;
    await act(async () => {
      hook().undoLastEdit();
    });
    await waitFor(() => {
      expect(calls.filter(c => c.method === 'PUT meal')).toHaveLength(2);
    });
    expect(calls.filter(c => c.method === 'PUT plan')).toHaveLength(0);
    const [sourcePut, targetPut] = calls.filter(c => c.method === 'PUT meal');
    // Restore order is source first (the member is transiently
    // in both meals, never in neither).
    expect(sourcePut!.url).toBe(MEAL_ID);
    expect(
      (sourcePut!.body as {recipes: {recipeId: string}[]}).recipes.map(
        r => r.recipeId,
      ),
    ).toEqual(['recipe-uuid-1']);
    expect(targetPut!.url).toBe(MEAL2_ID);
    expect((targetPut!.body as {recipes: unknown[]}).recipes).toEqual([]);
    await waitFor(() => {
      expect(hook().pendingUndo).toBeNull();
    });
  });

  test('undo (#931): a member-to-day drag offers an undo that restores the plan and source meal and deletes the created meal', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(planWithEntries([mealEntry()]));
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-uuid-1`,
        'day:2026-01-03',
      );
    });
    await waitFor(() => {
      expect(hook().pendingUndo?.message).toBe('Moved “Test Recipe”');
    });
    expect(hook().pendingUndo?.createdMealId).toBe('meal-created-1');
    calls.length = 0;
    await act(async () => {
      hook().undoLastEdit();
    });
    await waitFor(() => {
      expect(calls.map(c => c.method)).toEqual([
        'PUT plan',
        'PUT meal',
        'DELETE meal',
      ]);
    });
    const planPut = calls[0]!.body as {entries: unknown[]};
    expect(planPut.entries).toHaveLength(1);
    const sourcePut = calls[1]!.body as {recipes: {recipeId: string}[]};
    expect(sourcePut.recipes.map(r => r.recipeId)).toEqual(['recipe-uuid-1']);
    expect(calls[2]!.url).toBe('meal-created-1');
    await waitFor(() => {
      expect(hook().pendingUndo).toBeNull();
    });
  });

  test('undo (#931): a 409 on the drag-undo restore refetches the plan and the meal and retries both', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    let planPuts = 0;
    let mealPuts = 0;
    server.use(
      http.put(`${API}/api/meal-plans/:id`, async ({request}) => {
        planPuts += 1;
        const body = await request.json();
        calls.push({method: 'PUT plan', url: '', body});
        if (planPuts === 2) {
          return HttpResponse.json({error: 'Conflict'}, {status: 409});
        }
        return HttpResponse.json(makeMealPlanDetail());
      }),
      http.get(`${API}/api/meal-plans/:id`, () =>
        HttpResponse.json(planWithEntries([mealEntry(), recipeEntry()])),
      ),
      http.put(`${API}/api/meals/:id`, async ({params, request}) => {
        mealPuts += 1;
        const body = await request.json();
        calls.push({method: 'PUT meal', url: String(params['id']), body});
        if (mealPuts === 2) {
          return HttpResponse.json({error: 'Conflict'}, {status: 409});
        }
        return HttpResponse.json(makeMealDetail({id: String(params['id'])}));
      }),
    );
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    await act(async () => {
      hook().handleDragEnd(
        `entry:recipe:recipe-uuid-2@${DAY1}`,
        `meal:meal:${MEAL_ID}@${DAY1}`,
      );
    });
    await waitFor(() => {
      expect(hook().pendingUndo?.message).toBe('Moved “Side Salad”');
    });
    await act(async () => {
      hook().undoLastEdit();
    });
    await waitFor(() => {
      expect(planPuts).toBe(3);
      expect(mealPuts).toBe(3);
    });
    await waitFor(() => {
      expect(hook().pendingUndo).toBeNull();
    });
    expect(hook().editingError).toBeNull();
  });

  test('undo (#931 + #930): a repeated identical drag replaces the undo and restarts the auto-dismiss timer', async () => {
    const calls: RecordedCall[] = [];
    wireApi(calls);
    const {hook} = await renderHook(
      planWithEntries([mealEntry(), recipeEntry()]),
    );
    const setTimeoutSpy = vi.spyOn(global, 'setTimeout');
    const clearTimeoutSpy = vi.spyOn(global, 'clearTimeout');
    try {
      const autoDismissTimers = () =>
        setTimeoutSpy.mock.calls
          .map((call, index) => ({
            delay: call[1],
            result: setTimeoutSpy.mock.results[index]?.value as unknown,
          }))
          .filter(({delay}) => delay === 8000);
      await act(async () => {
        hook().handleDragEnd(
          `entry:recipe:recipe-uuid-2@${DAY1}`,
          `meal:meal:${MEAL_ID}@${DAY1}`,
        );
      });
      await waitFor(() => {
        expect(hook().pendingUndo?.message).toBe('Moved “Side Salad”');
      });
      expect(autoDismissTimers()).toHaveLength(1);
      const firstTimer = autoDismissTimers()[0]!.result;
      // The same drag again (the hook's plan prop is unchanged
      // in this harness): the replacement drag undo's message is
      // identical, so a message-keyed effect would not re-run.
      await act(async () => {
        hook().handleDragEnd(
          `entry:recipe:recipe-uuid-2@${DAY1}`,
          `meal:meal:${MEAL_ID}@${DAY1}`,
        );
      });
      await waitFor(() => {
        expect(autoDismissTimers()).toHaveLength(2);
      });
      expect(clearTimeoutSpy).toHaveBeenCalledWith(firstTimer);
      expect(hook().pendingUndo?.message).toBe('Moved “Side Salad”');
    } finally {
      setTimeoutSpy.mockRestore();
      clearTimeoutSpy.mockRestore();
    }
  });

  test('a failing drag write surfaces the error', async () => {
    wireApi([]);
    server.use(
      http.put(`${API}/api/meals/:id`, () =>
        HttpResponse.json({error: 'Meal exploded'}, {status: 500}),
      ),
    );
    const {hook} = await renderHook(
      planWithEntries([
        mealEntry(),
        mealEntry({id: 'entry-meal-2', mealId: MEAL2_ID, day: DAY2}),
      ]),
    );
    await act(async () => {
      hook().handleDragEnd(
        `member:meal:${MEAL_ID}@${DAY1}:recipe-uuid-1`,
        `meal:meal:${MEAL2_ID}@${DAY2}`,
      );
    });
    await waitFor(() => {
      expect(hook().editingError).toBeTruthy();
    });
  });
});
