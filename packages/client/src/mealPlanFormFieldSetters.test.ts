import React from 'react';
import {act, renderHook} from '@testing-library/react';

import {createMealPlanFormFieldSetters} from './mealPlanFormFieldSetters.js';
import type {MealPlanFormDraft} from './mealPlanFormHelpers.js';

const emptyDraft = (): MealPlanFormDraft => ({
  title: '',
  notes: '',
  startsOn: '',
  endsOn: '',
  selectedKeys: [],
  quantityByKey: {},
  servingsByRecipeId: {},
  servingsToEatByRecipeId: {},
  dayByKey: {},
});

describe('createMealPlanFormFieldSetters', () => {
  test('updates draft fields', () => {
    let draft = emptyDraft();
    const setDraft = (
      value: MealPlanFormDraft | ((c: MealPlanFormDraft) => MealPlanFormDraft),
    ) => {
      draft = typeof value === 'function' ? value(draft) : value;
    };
    const setters = createMealPlanFormFieldSetters(setDraft);

    setters.setTitle('Week');
    setters.setNotes('notes');
    setters.setStartsOn('2026-01-01');
    setters.setEndsOn('2026-01-07');
    setters.setSelectedKeys(['meal:m1']);
    setters.setQuantityByKey({'meal:m1': 2});
    setters.setServingsByRecipeId(current => ({...current, r1: 3}));
    setters.setServingsToEatByRecipeId(current => ({...current, r1: 2}));

    expect(draft).toEqual({
      title: 'Week',
      notes: 'notes',
      startsOn: '2026-01-01',
      endsOn: '2026-01-07',
      selectedKeys: ['meal:m1'],
      quantityByKey: {'meal:m1': 2},
      servingsByRecipeId: {r1: 3},
      servingsToEatByRecipeId: {r1: 2},
      dayByKey: {},
    });
  });

  test('works with renderHook state', () => {
    const {result} = renderHook(() => {
      const [draft, setDraft] = React.useState(emptyDraft());
      return {...draft, ...createMealPlanFormFieldSetters(setDraft)};
    });

    act(() => {
      result.current.setTitle('Plan');
    });
    expect(result.current.title).toBe('Plan');
  });
});

describe('createMealPlanFormFieldSetters setDayByKey (#779 coverage)', () => {
  test('applies a replacement record and an updater function to dayByKey', () => {
    let draft = emptyDraft();
    const setDraft = (
      value: MealPlanFormDraft | ((c: MealPlanFormDraft) => MealPlanFormDraft),
    ) => {
      draft = typeof value === 'function' ? value(draft) : value;
    };
    const setters = createMealPlanFormFieldSetters(setDraft);

    setters.setDayByKey({'meal:m1': '2026-01-02'});
    expect(draft.dayByKey).toEqual({'meal:m1': '2026-01-02'});

    setters.setDayByKey(current => ({...current, 'recipe:r1': '2026-01-03'}));
    expect(draft.dayByKey).toEqual({
      'meal:m1': '2026-01-02',
      'recipe:r1': '2026-01-03',
    });
    // Other fields are untouched by the string-record updater.
    expect(draft.title).toBe('');
    expect(draft.quantityByKey).toEqual({});
  });
});
