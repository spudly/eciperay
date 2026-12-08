import {fireEvent} from '@testing-library/react-native';
import {Dimensions, Linking} from 'react-native';
import type {
  AggregatedNutrition,
  MealPlanDetail,
  MealPlanNutrition,
} from '@eciperay/types';
import React, {act} from 'react';

import {renderWithProviders} from '../../__tests__/testUtils';

import {MealPlanDetailView} from './MealPlanDetailView';
import type {MealPlanInlineEditing} from './useMealPlanInlineEditing';

/**
 * The MealPlanDetailView host contract (#49, Wave A): the design system's
 * MealPlanDetailPage renders the screen, so these tests pin what the host
 * composes for it — the plan meta lines, the goal rows with the app's rounding
 * and band wording, the entry meta lines, and the press routing — in the same
 * composition the hand-rolled view rendered. The screen test covers the same
 * surface end to end through the query.
 */

const nutrition = (
  overrides: Partial<AggregatedNutrition> = {},
): AggregatedNutrition => ({
  calories: 500,
  proteinG: 30,
  carbsG: 40,
  fatG: 10,
  fiberG: 5,
  sugarG: 8,
  sodiumMg: 900,
  preparedWeightG: 800,
  satietyScore: 50,
  status: 'ready',
  ...overrides,
});

const planNutrition = (
  overrides: Partial<AggregatedNutrition> = {},
): MealPlanNutrition => ({...nutrition(overrides), perDay: null});

const makePlan = (overrides: Partial<MealPlanDetail> = {}): MealPlanDetail => ({
  id: 'plan-1',
  userId: 'user-1',
  title: 'This week',
  notes: 'Use up the spinach',
  startsOn: '2026-10-19',
  endsOn: '2026-10-25',
  entryCount: 2,
  nutrition: planNutrition(),
  goalProgress: null,
  createdAt: '2026-10-18T00:00:00.000Z',
  updatedAt: '2026-10-18T00:00:00.000Z',
  entries: [
    {
      type: 'meal',
      id: 'entry-meal',
      mealId: 'meal-1',
      sortOrder: 0,
      quantity: 2,
      day: null,
      title: 'Sunday Dinner',
      // Distinct counts (#498): the subtitle labels recipes, so it
      // must read recipeCount (3), not the member total (4).
      memberCount: 4,
      recipeCount: 3,
      nutrition: nutrition({calories: 300, proteinG: 20, satietyScore: null}),
    },
    {
      type: 'recipe',
      id: 'entry-recipe',
      recipeId: 'recipe-1',
      sortOrder: 1,
      quantity: 1,
      day: null,
      servingsToCook: 4,
      servingsToEat: 4,
      title: 'Test Recipe',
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
    },
  ],
  ...overrides,
});

// The view's navigation inputs are hrefs since @spudly/ui 1.15.0
// (#248): the screen composes deep links, and a press on a link in
// the DS page opens its href through Linking.
const TEST_GOALS_HREF = 'app://profile';
const TEST_EDIT_HREF = 'app://meal-plans/plan-1/edit';
const TEST_SHOPPING_LIST_HREF = 'app://meal-plans/plan-1/shopping-list';

// @spudly/ui's page reads the width through useWindowDimensions(),
// which subscribes to Dimensions change events: setting the width
// must happen inside act() so the change event is processed without
// act(...) warnings, and it must happen before render so the page's
// first render already sees the intended breakpoint side.
const setWindowWidth = (width: number) => {
  const originalWindow = Dimensions.get('window');
  act(() => {
    Dimensions.set({
      window: {...originalWindow, width},
      screen: {...originalWindow, width},
    });
  });
  return originalWindow;
};

const restoreWindow = (originalWindow: ReturnType<typeof Dimensions.get>) => {
  act(() => {
    Dimensions.set({window: originalWindow, screen: originalWindow});
  });
};

const handlers = () => ({
  editHref: TEST_EDIT_HREF,
  shoppingListHref: TEST_SHOPPING_LIST_HREF,
  goalsHref: TEST_GOALS_HREF,
  entryHref: (kind: 'meal' | 'recipe', targetId: string) =>
    kind === 'meal' ? `app://meals/${targetId}` : `app://recipes/${targetId}`,
});

describe('MealPlanDetailView', () => {
  beforeEach(() => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  test('renders the plan meta lines composed from the plan', async () => {
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        {...handlers()}
      />,
    );
    expect(await findByText('This week')).toBeTruthy();
    expect(await findByText('Use up the spinach')).toBeTruthy();
    // The raw date strings joined with " – ", unreformatted.
    expect(await findByText('2026-10-19 – 2026-10-25')).toBeTruthy();
    // The standalone nutrition line, and the same summary again inside
    // the goals section as its Plan total line.
    expect(
      await findByText(
        '500 cal · 30g protein · 40g carbs · 35g net carbs · 10g fat · satiety 50',
      ),
    ).toBeTruthy();
    expect(
      await findByText(
        'Plan total: 500 cal · 30g protein · 40g carbs · 35g net carbs · 10g fat · satiety 50',
      ),
    ).toBeTruthy();
  });

  test('renders the month view for dated entries at desktop width (#646 tranche 3, DS #954)', async () => {
    const plan = makePlan();
    // Pin both entries to the plan's first day (2026-10-19, a Monday):
    // the host supplies the month model for the plan's anchor month
    // and the DS page renders its month grid instead of the week
    // grid at/above the tablet breakpoint.
    plan.entries = plan.entries.map(entry => ({...entry, day: '2026-10-19'}));
    // @spudly/ui's page owns the tablet breakpoint (#941): below
    // 768px it renders the day view instead, and the Jest window is
    // narrower than that — widen it for this month-view test and
    // restore it afterwards.
    const originalWindow = setWindowWidth(1024);
    try {
      const {findAllByText, findByText} = await renderWithProviders(
        <MealPlanDetailView
          plan={plan}
          {...handlers()}
        />,
      );
      // The month label and the host-owned month navigation.
      expect(await findByText('October 2026')).toBeTruthy();
      expect(await findByText('Previous month')).toBeTruthy();
      expect(await findByText('Next month')).toBeTruthy();
      // Weekday headings repeat across the month's week rows, and
      // the plan's day cell carries its date line and entry titles
      // (month cells show titles only — totals and full rows live
      // in the day view, asserted by the day-view test below).
      expect((await findAllByText('Monday')).length).toBeGreaterThan(0);
      expect((await findAllByText('Tuesday')).length).toBeGreaterThan(0);
      expect(await findByText('2026-10-19')).toBeTruthy();
      expect(await findByText('Sunday Dinner')).toBeTruthy();
    } finally {
      restoreWindow(originalWindow);
    }
  });

  test('renders the single-day view below the tablet breakpoint, with day navigation (#941)', async () => {
    // The Jest window is narrower than @spudly/ui 15's tablet
    // breakpoint (768), so the DS page switches internally to the
    // day view (#941, decision B): only the first day renders, and
    // its Previous/Next navigation moves through the week without
    // any host focus wiring (no inline editing is passed here).
    const plan = makePlan();
    plan.entries = plan.entries.map(entry => ({...entry, day: '2026-10-19'}));
    // Pin the width explicitly below the breakpoint instead of
    // relying on the Jest default, so a width leaked by another
    // test cannot silently flip this one to the week grid.
    const originalWindow = setWindowWidth(375);
    try {
      const {findByLabelText, findByText, queryByText} =
        await renderWithProviders(
          <MealPlanDetailView plan={plan} {...handlers()} />,
        );
      expect(await findByText('Monday')).toBeTruthy();
      // The day's Calories row comes from the host-provided dailyTotals:
      // the meal entry's 300 cal scaled by its quantity of 2 (the recipe
      // entry has no usable nutrition and contributes nothing).
      expect(await findByText('600 cal')).toBeTruthy();
      // Entry rows are links whose visible title text is split
      // across the kind prefix and the title, so findByText on the
      // bare title never matches; the row is found by its title
      // label instead (the convention the entry tests below use).
      expect(await findByLabelText(/Sunday Dinner/)).toBeTruthy();
      expect(queryByText('Tuesday')).toBeNull();
      fireEvent.press(await findByText('Next day'));
      expect(await findByText('Tuesday')).toBeTruthy();
      expect(queryByText('Monday')).toBeNull();
    } finally {
      restoreWindow(originalWindow);
    }
  });

  test('truncates an over-limit day in the month grid with a "+N more" line (#954)', async () => {
    // Six entries on the plan's first day, at desktop width: the
    // DS month grid's fixed per-cell limit (4, the week grid's
    // limit) renders the first four titles and a "+2 more" line;
    // the rest belong to the day view.
    const plan = makePlan();
    plan.entries = [0, 1, 2, 3, 4, 5].map(index => ({
      type: 'recipe' as const,
      id: `entry-recipe-${index}`,
      recipeId: `recipe-${index}`,
      sortOrder: index,
      quantity: 1,
      day: '2026-10-19',
      servingsToCook: 4,
      servingsToEat: 4,
      title: `Grid Recipe ${index + 1}`,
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
    }));
    const originalWindow = setWindowWidth(1024);
    try {
      const {findByText, queryByText} = await renderWithProviders(
        <MealPlanDetailView plan={plan} {...handlers()} />,
      );
      // Month cells render entry titles as plain text (no link
      // rows), so titles are found by text here, unlike the week
      // grid's link rows in the day view.
      expect(await findByText('Grid Recipe 1')).toBeTruthy();
      expect(await findByText('Grid Recipe 4')).toBeTruthy();
      expect(await findByText('+2 more')).toBeTruthy();
      expect(queryByText('Grid Recipe 5')).toBeNull();
      expect(queryByText('Grid Recipe 6')).toBeNull();
    } finally {
      restoreWindow(originalWindow);
    }
  });

  test('omits the date range unless the plan has both dates', async () => {
    const {queryByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan({endsOn: null})}
        {...handlers()}
      />,
    );
    // The header date range is omitted; the week view may still show the
    // plan's startsOn as its single day column (#539 fallback grouping).
    expect(queryByText('2026-10-19 – 2026-10-25')).toBeNull();
  });

  test('composes goal rows with the app rounding and band wording', async () => {
    const plan = makePlan({
      // A dated plan: the server sets perDay, so the compared figures
      // really are per-day averages.
      nutrition: {...planNutrition(), perDay: nutrition()},
      goalProgress: {
        calories: {
          min: 1800,
          max: 2200,
          actual: 850.4,
          delta: -949.6,
          band: 'under',
        },
        proteinG: {min: 110, max: null, actual: 120, delta: 0, band: 'onTrack'},
        carbsG: null,
        fatG: null,
        satietyScore: {min: null, max: 60, actual: 75, delta: 15, band: 'over'},
      },
    });
    const {findByText, queryByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={plan}
        {...handlers()}
      />,
    );
    expect(await findByText('850 / 1,800–2,200 · Below goal')).toBeTruthy();
    // #266: goal rows are labelled as per-day averages (the plan has a
    // perDay figure) so they do not read as a conflicting plan total.
    expect(await findByText('Calories (per-day avg)')).toBeTruthy();
    // Satiety is a ratio-based plan-wide score (the per-day and
    // whole-plan figures are identical), so its row never carries the
    // per-day / plan-total qualifier (CodeRabbit on #272).
    expect(await findByText('Satiety (plan-wide score)')).toBeTruthy();
    expect(queryByText('Satiety (per-day avg)')).toBeNull();
    expect(await findByText('120 / at least 110 · On track')).toBeTruthy();
    expect(await findByText('75 / up to 60 · Above goal')).toBeTruthy();
    // Progress present: no set-goals hint.
    expect(
      queryByText('Set daily nutrition goals to compare this plan.'),
    ).toBeNull();
  });

  test('labels goal rows as plan totals when the plan has no per-day figure', async () => {
    // Undated plan (the default fixture's perDay is null): the server
    // compares the whole-plan total against the daily goals, so the
    // rows must not claim to be per-day averages (CodeRabbit on #272).
    const plan = makePlan({
      startsOn: null,
      endsOn: null,
      goalProgress: {
        calories: {
          min: 1800,
          max: 2200,
          actual: 850.4,
          delta: -949.6,
          band: 'under',
        },
        proteinG: null,
        carbsG: null,
        fatG: null,
        satietyScore: {min: null, max: 60, actual: 75, delta: 15, band: 'over'},
      },
    });
    const {findByText, queryByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={plan}
        {...handlers()}
      />,
    );
    expect(await findByText('Calories (plan total)')).toBeTruthy();
    expect(queryByText('Calories (per-day avg)')).toBeNull();
    // Satiety is not a plan total either — same plan-wide label as the
    // dated case (CodeRabbit on #272).
    expect(await findByText('Satiety (plan-wide score)')).toBeTruthy();
    expect(queryByText('Satiety (plan total)')).toBeNull();
  });

  test('renders goal copy from the en-XA Lingui catalog (#465)', async () => {
    // Lower-only calorie goal with no per-day figure: the range
    // qualifier, band label, and plan-total qualifier render
    // pseudo-localized from the app catalog.
    const plan = makePlan({
      startsOn: null,
      endsOn: null,
      goalProgress: {
        calories: {
          min: 1800,
          max: null,
          actual: 500,
          delta: -1300,
          band: 'under',
        },
        proteinG: null,
        carbsG: null,
        fatG: null,
        satietyScore: null,
      },
    });
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView plan={plan} {...handlers()} />,
      {locale: 'en-XA'},
    );
    expect(await findByText('Calories~ (plan total)~')).toBeTruthy();
    expect(await findByText('500 / at least 1,800~ · Below goal~')).toBeTruthy();
  });

  test('shows the set-goals hint when there is nutrition but no progress', async () => {
    const props = handlers();
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        {...props}
      />,
    );
    expect(
      await findByText('Set daily nutrition goals to compare this plan.'),
    ).toBeTruthy();
    fireEvent.press(await findByText('Set nutrition goals'));
    expect(Linking.openURL).toHaveBeenCalledWith(TEST_GOALS_HREF);
  });

  test('shows the set-goals hint when nutrition is present but unavailable and there is no progress', async () => {
    const props = handlers();
    const {findByText, queryByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan({nutrition: planNutrition({status: 'unavailable'})})}
        {...props}
      />,
    );
    // No summary line anywhere — the formatter returns none — but the
    // goals section is forced visible with its hint (DS #78 "shown").
    expect(queryByText(/Plan total:/)).toBeNull();
    expect(
      await findByText('Set daily nutrition goals to compare this plan.'),
    ).toBeTruthy();
    fireEvent.press(await findByText('Set nutrition goals'));
    expect(Linking.openURL).toHaveBeenCalledWith(TEST_GOALS_HREF);
  });

  test('composes goal rows when nutrition is unavailable but progress exists', async () => {
    const plan = makePlan({
      nutrition: planNutrition({status: 'unavailable'}),
      goalProgress: {
        calories: {
          min: 1800,
          max: 2200,
          actual: 500,
          delta: -1300,
          band: 'under',
        },
        proteinG: null,
        carbsG: null,
        fatG: null,
        satietyScore: null,
      },
    });
    const {findByText, queryByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={plan}
        {...handlers()}
      />,
    );
    // "auto" branch: progress alone drives the section — rows, no hint.
    expect(await findByText('500 / 1,800–2,200 · Below goal')).toBeTruthy();
    expect(
      queryByText('Set daily nutrition goals to compare this plan.'),
    ).toBeNull();
  });

  test('renders no goals section when the plan has neither progress nor nutrition', async () => {
    const {queryByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan({nutrition: null})}
        {...handlers()}
      />,
    );
    expect(queryByText('Nutrition goals')).toBeNull();
    expect(
      queryByText('Set daily nutrition goals to compare this plan.'),
    ).toBeNull();
  });

  test('composes entry meta lines and routes entry presses by kind', async () => {
    const props = handlers();
    const {findByLabelText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        {...props}
      />,
    );
    // Entry rows are links: the meta line is part of the row's
    // accessible name ("title, subtitle"), and the row itself is
    // found by its title label.
    expect(
      await findByLabelText(/Qty 2 · 3 recipes · 300 cal · 20g protein/),
    ).toBeTruthy();
    expect(
      await findByLabelText(/Qty 1 · Servings to cook: 4 · Servings to eat: 4/),
    ).toBeTruthy();
    fireEvent.press(
      await findByLabelText(
        'Meal · Sunday Dinner, Qty 2 · 3 recipes · 300 cal · 20g protein · 40g carbs · 35g net carbs · 10g fat',
      ),
    );
    expect(Linking.openURL).toHaveBeenCalledWith('app://meals/meal-1');
    fireEvent.press(
      await findByLabelText(
        'Recipe · Test Recipe, Qty 1 · Servings to cook: 4 · Servings to eat: 4',
      ),
    );
    expect(Linking.openURL).toHaveBeenCalledWith('app://recipes/recipe-1');
  });

  test('an access-lost recipe entry shows its suffix and carries no press', async () => {
    const props = handlers();
    const plan = makePlan();
    const recipeEntry = plan.entries[1];
    if (recipeEntry?.type !== 'recipe') {
      throw new Error('fixture entry 1 must be the recipe entry');
    }
    recipeEntry.accessLost = true;
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={plan}
        {...props}
      />,
    );
    const title = await findByText('Recipe · Test Recipe (unavailable)');
    // The DS row mirrors the app's disabled Pressable: no press handler
    // anywhere above the title, and the row is marked disabled.
    let node: typeof title | null = title;
    let sawPress = false;
    let sawDisabled = false;
    while (node) {
      if (typeof node.props.onPress === 'function') {
        sawPress = true;
      }
      if (node.props.accessibilityState?.disabled) {
        sawDisabled = true;
      }
      node = node.parent;
    }
    expect(sawPress).toBe(false);
    expect(sawDisabled).toBe(true);
    expect(Linking.openURL).not.toHaveBeenCalledWith('app://recipes/recipe-1');
  });

  test('renders the undo snackbar from a pending undo and routes its presses (#777)', async () => {
    const onUndo = jest.fn();
    const onDismiss = jest.fn();
    const inlineEditing = {
      editingError: null,
      focusedDayId: null,
      handlers: {
        onAddMealToDay: jest.fn(),
        onAddRecipeToDay: jest.fn(),
        onAddRecipeToMeal: jest.fn(),
        onDeleteEntry: jest.fn(),
        onEntryQuantityChange: jest.fn(),
        onEntryServingsChange: jest.fn(),
        onDeleteMember: jest.fn(),
        onMemberServingsChange: jest.fn(),
        onFocusedDayChange: jest.fn(),
      },
      pendingUndo: {entries: [], message: 'Deleted “Test Recipe”'},
      undoLastEdit: onUndo,
      dismissUndo: onDismiss,
      mealDetailsByMealId: new Map(),
      picker: null,
      searchText: '',
      setSearchText: jest.fn(),
      isSearching: false,
      pickerOptions: [],
      selectPickerOption: jest.fn(),
      closePicker: jest.fn(),
      isMovePickerOpen: false,
      moveEntries: [],
      moveDays: [],
      moveEntryToDay: jest.fn(),
      openMovePicker: jest.fn(),
      closeMovePicker: jest.fn(),
    } as unknown as MealPlanInlineEditing;
    const {findByLabelText, findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    expect(await findByText('Deleted “Test Recipe”')).toBeTruthy();
    fireEvent.press(await findByLabelText('Undo the last meal plan edit'));
    expect(onUndo).toHaveBeenCalledTimes(1);
    fireEvent.press(await findByLabelText('Dismiss the undo message'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('renders the entry picker through the DS page and routes its callbacks (#811)', async () => {
    const selectPickerOption = jest.fn();
    const setSearchText = jest.fn();
    const closePicker = jest.fn();
    const inlineEditing = {
      editingError: null,
      focusedDayId: null,
      handlers: {
        onAddMealToDay: jest.fn(),
        onAddRecipeToDay: jest.fn(),
        onAddRecipeToMeal: jest.fn(),
        onDeleteEntry: jest.fn(),
        onEntryQuantityChange: jest.fn(),
        onEntryServingsChange: jest.fn(),
        onDeleteMember: jest.fn(),
        onMemberServingsChange: jest.fn(),
        onFocusedDayChange: jest.fn(),
      },
      pendingUndo: null,
      undoLastEdit: jest.fn(),
      dismissUndo: jest.fn(),
      mealDetailsByMealId: new Map(),
      picker: {kind: 'meal', day: '2026-10-19'},
      searchText: '',
      setSearchText,
      isSearching: false,
      pickerOptions: [{kind: 'meal', id: 'meal-1', title: 'Sunday Dinner'}],
      selectPickerOption,
      closePicker,
      isMovePickerOpen: false,
      moveEntries: [],
      moveDays: [],
      moveEntryToDay: jest.fn(),
      openMovePicker: jest.fn(),
      closeMovePicker: jest.fn(),
    } as unknown as MealPlanInlineEditing;
    const {findByLabelText, findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    expect(await findByText('Add a meal to 2026-10-19')).toBeTruthy();
    expect(await findByText('Meal · Sunday Dinner')).toBeTruthy();
    fireEvent.press(await findByLabelText('Add Sunday Dinner'));
    expect(selectPickerOption).toHaveBeenCalledWith({
      kind: 'meal',
      id: 'meal-1',
      title: 'Sunday Dinner',
    });
    fireEvent.press(await findByLabelText('Cancel adding'));
    expect(closePicker).toHaveBeenCalledTimes(1);
  });

  test('renders the two-step move picker through the DS page (#811)', async () => {
    const moveEntryToDay = jest.fn();
    const openMovePicker = jest.fn();
    const closeMovePicker = jest.fn();
    const inlineEditing = {
      editingError: null,
      focusedDayId: null,
      handlers: {
        onAddMealToDay: jest.fn(),
        onAddRecipeToDay: jest.fn(),
        onAddRecipeToMeal: jest.fn(),
        onDeleteEntry: jest.fn(),
        onEntryQuantityChange: jest.fn(),
        onEntryServingsChange: jest.fn(),
        onDeleteMember: jest.fn(),
        onMemberServingsChange: jest.fn(),
        onFocusedDayChange: jest.fn(),
      },
      pendingUndo: null,
      undoLastEdit: jest.fn(),
      dismissUndo: jest.fn(),
      mealDetailsByMealId: new Map(),
      picker: null,
      searchText: '',
      setSearchText: jest.fn(),
      isSearching: false,
      pickerOptions: [],
      selectPickerOption: jest.fn(),
      closePicker: jest.fn(),
      isMovePickerOpen: true,
      moveEntries: [
        {
          clientKey: 'meal:meal-1@2026-10-19',
          title: 'Sunday Dinner',
          day: '2026-10-19',
        },
      ],
      moveDays: ['2026-10-19', '2026-10-20'],
      moveEntryToDay,
      openMovePicker,
      closeMovePicker,
    } as unknown as MealPlanInlineEditing;
    const {findAllByText, findByLabelText, findByText} =
      await renderWithProviders(
        <MealPlanDetailView
          plan={makePlan()}
          inlineEditing={inlineEditing}
          {...handlers()}
        />,
      );
    // The DS move trigger and the open panel's title both read
    // "Move to day…".
    expect((await findAllByText('Move to day…')).length).toBeGreaterThan(0);
    // Step one's close control routes through the hook's close handler.
    fireEvent.press(await findByLabelText('Cancel moving'));
    expect(closeMovePicker).toHaveBeenCalledTimes(1);
    fireEvent.press(
      await findByLabelText('Move Sunday Dinner to another day'),
    );
    expect(await findByText('Move “Sunday Dinner” to…')).toBeTruthy();
    expect(await findByText('2026-10-19 (current day)')).toBeTruthy();
    // Step two's close control also routes through the hook's close
    // handler, and clearing the selection returns the picker to step one.
    fireEvent.press(await findByLabelText('Cancel moving'));
    expect(closeMovePicker).toHaveBeenCalledTimes(2);
    fireEvent.press(
      await findByLabelText('Move Sunday Dinner to another day'),
    );
    expect(await findByText('Move “Sunday Dinner” to…')).toBeTruthy();
    fireEvent.press(
      await findByLabelText('Move Sunday Dinner to 2026-10-20'),
    );
    expect(moveEntryToDay).toHaveBeenCalledWith(
      'meal:meal-1@2026-10-19',
      '2026-10-20',
    );
  });

  test('routes the Shopping list and Edit actions', async () => {
    const props = handlers();
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        {...props}
      />,
    );
    fireEvent.press(await findByText('Shopping list'));
    expect(Linking.openURL).toHaveBeenCalledWith(TEST_SHOPPING_LIST_HREF);
    fireEvent.press(await findByText('Edit'));
    expect(Linking.openURL).toHaveBeenCalledWith(TEST_EDIT_HREF);
  });
});

describe('MealPlanDetailView remaining arms (#787 tranche C)', () => {
  test('navigates months in the desktop month view', async () => {
    const plan = makePlan();
    plan.entries = plan.entries.map(entry => ({...entry, day: '2026-10-19'}));
    const originalWindow = setWindowWidth(1024);
    try {
      const {findByText, getByText} = await renderWithProviders(
        <MealPlanDetailView plan={plan} {...handlers()} />,
      );
      expect(await findByText('October 2026')).toBeTruthy();
      await fireEvent.press(getByText('Next month'));
      expect(await findByText('November 2026')).toBeTruthy();
      await fireEvent.press(getByText('Previous month'));
      await fireEvent.press(getByText('Previous month'));
      expect(await findByText('September 2026')).toBeTruthy();
    } finally {
      restoreWindow(originalWindow);
    }
  });

  test('renders an empty range label when a goal field has no bounds', async () => {
    const plan = makePlan({
      goalProgress: {
        calories: {min: null, max: null, actual: 500, delta: 0, band: 'under'},
        proteinG: null,
        carbsG: null,
        fatG: null,
        satietyScore: null,
      },
    });
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView plan={plan} {...handlers()} />,
    );
    expect(await findByText('500 /  · Below goal')).toBeTruthy();
  });

  test('renders the protein goal row without a calories row', async () => {
    const plan = makePlan({
      goalProgress: {
        calories: null,
        proteinG: {min: 110, max: null, actual: 120, delta: 0, band: 'onTrack'},
        carbsG: null,
        fatG: null,
        satietyScore: null,
      },
    });
    const {findByText, queryByText} = await renderWithProviders(
      <MealPlanDetailView plan={plan} {...handlers()} />,
    );
    expect(await findByText('120 / at least 110 · On track')).toBeTruthy();
    expect(queryByText(/Calories \(/)).toBeNull();
  });
});

describe('MealPlanDetailView picker branch coverage (#811)', () => {
  const makeInlineEditing = (
    overrides: Record<string, unknown> = {},
  ): MealPlanInlineEditing =>
    ({
      editingError: null,
      focusedDayId: null,
      handlers: {
        onAddMealToDay: jest.fn(),
        onAddRecipeToDay: jest.fn(),
        onAddRecipeToMeal: jest.fn(),
        onDeleteEntry: jest.fn(),
        onEntryQuantityChange: jest.fn(),
        onEntryServingsChange: jest.fn(),
        onDeleteMember: jest.fn(),
        onMemberServingsChange: jest.fn(),
        onFocusedDayChange: jest.fn(),
      },
      pendingUndo: null,
      undoLastEdit: jest.fn(),
      dismissUndo: jest.fn(),
      mealDetailsByMealId: new Map(),
      picker: null,
      searchText: '',
      setSearchText: jest.fn(),
      isSearching: false,
      pickerOptions: [],
      selectPickerOption: jest.fn(),
      closePicker: jest.fn(),
      isMovePickerOpen: false,
      moveEntries: [],
      moveDays: [],
      moveEntryToDay: jest.fn(),
      openMovePicker: jest.fn(),
      closeMovePicker: jest.fn(),
      ...overrides,
    }) as unknown as MealPlanInlineEditing;

  test('renders a recipe picker for a day, with recipe option rows and search wiring', async () => {
    const selectPickerOption = jest.fn();
    const setSearchText = jest.fn();
    const inlineEditing = makeInlineEditing({
      picker: {kind: 'recipe', day: '2026-10-19'},
      setSearchText,
      selectPickerOption,
      pickerOptions: [{kind: 'recipe', id: 'recipe-9', title: 'Pesto Pasta'}],
    });
    const {findByLabelText, findByPlaceholderText, findByText} =
      await renderWithProviders(
        <MealPlanDetailView
          plan={makePlan()}
          inlineEditing={inlineEditing}
          {...handlers()}
        />,
      );
    // Title arm: picker.kind === 'recipe' names the day.
    expect(await findByText('Add a recipe to 2026-10-19')).toBeTruthy();
    // Option prefix arm: a recipe option carries the "Recipe · " prefix.
    expect(await findByText('Recipe · Pesto Pasta')).toBeTruthy();
    // Search arms: a non-meal picker uses the recipe placeholder /
    // accessible name, and typing routes through setSearchText.
    const searchField = await findByPlaceholderText('Search recipes…');
    expect(searchField).toBeTruthy();
    expect(await findByLabelText('Search recipes to add')).toBeTruthy();
    fireEvent.changeText(searchField, 'pesto');
    expect(setSearchText).toHaveBeenCalledWith('pesto');
    fireEvent.press(await findByLabelText('Add Pesto Pasta'));
    expect(selectPickerOption).toHaveBeenCalledWith({
      kind: 'recipe',
      id: 'recipe-9',
      title: 'Pesto Pasta',
    });
  });

  test('renders a recipe-to-meal picker titled with the meal title', async () => {
    const inlineEditing = makeInlineEditing({
      picker: {
        kind: 'recipeToMeal',
        mealId: 'meal-1',
        mealTitle: 'Sunday Dinner',
      },
      pickerOptions: [{kind: 'recipe', id: 'recipe-9', title: 'Pesto Pasta'}],
    });
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    // Title arm: neither 'meal' nor 'recipe' — the mealTitle fallback.
    expect(await findByText('Add a recipe to Sunday Dinner')).toBeTruthy();
    expect(await findByText('Recipe · Pesto Pasta')).toBeTruthy();
  });

  test('ignores a picker selection whose host option is no longer in the options', async () => {
    const selectPickerOption = jest.fn();
    const pickerOptions = [
      {kind: 'meal' as const, id: 'meal-1', title: 'Sunday Dinner'},
    ];
    const inlineEditing = makeInlineEditing({
      picker: {kind: 'meal', day: '2026-10-19'},
      pickerOptions,
      selectPickerOption,
    });
    const {findByLabelText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    const row = await findByLabelText('Add Sunday Dinner');
    // The options changed after the panel rendered (e.g. a search
    // refresh landed first): the reported option id no longer maps
    // back to a host option, so onSelect's not-found arm drops it.
    pickerOptions.length = 0;
    fireEvent.press(row);
    expect(selectPickerOption).not.toHaveBeenCalled();
  });

  test('shows the meal empty message for an empty meal picker with no search text', async () => {
    const inlineEditing = makeInlineEditing({
      picker: {kind: 'meal', day: '2026-10-19'},
      pickerOptions: [],
      searchText: '',
    });
    const {findByPlaceholderText, findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    // Empty-message arm: not searching, no options, empty search,
    // meal kind.
    expect(await findByText('Type to search your meals.')).toBeTruthy();
    expect(await findByPlaceholderText('Search meals…')).toBeTruthy();
  });

  test('shows the recipe empty message for an empty recipe picker with no search text', async () => {
    const inlineEditing = makeInlineEditing({
      picker: {kind: 'recipe', day: '2026-10-19'},
      pickerOptions: [],
      searchText: '',
    });
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    // Empty-message arm: not searching, no options, empty search,
    // non-meal kind.
    expect(await findByText('Type to search recipes.')).toBeTruthy();
  });

  test('shows "No matches found." for an empty picker with search text', async () => {
    const inlineEditing = makeInlineEditing({
      picker: {kind: 'recipe', day: '2026-10-19'},
      pickerOptions: [],
      searchText: 'zzz',
    });
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    // Empty-message arm: a non-empty search text wins over the
    // type-to-search guidance.
    expect(await findByText('No matches found.')).toBeTruthy();
  });

  test('sets no empty message while a picker search is in flight', async () => {
    const inlineEditing = makeInlineEditing({
      picker: {kind: 'meal', day: '2026-10-19'},
      pickerOptions: [],
      searchText: 'sun',
      isSearching: true,
    });
    const {findByText, queryByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    // isSearching arm: the spread contributes no emptyMessage, and
    // the panel shows its searching label instead.
    expect(await findByText('Searching…')).toBeTruthy();
    expect(queryByText('No matches found.')).toBeNull();
    expect(queryByText('Type to search your meals.')).toBeNull();
  });

  test('shows the move picker empty message when there are no entries to move', async () => {
    const inlineEditing = makeInlineEditing({
      isMovePickerOpen: true,
      moveEntries: [],
      moveDays: ['2026-10-19'],
    });
    const {findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    // moveEntries.length === 0 arm of the step-one move picker.
    expect(await findByText('No entries to move.')).toBeTruthy();
  });

  test('renders a move-picker entry without a day detail when the entry has no day', async () => {
    const inlineEditing = makeInlineEditing({
      isMovePickerOpen: true,
      moveEntries: [
        {clientKey: 'recipe:recipe-1', title: 'Test Recipe', day: null},
      ],
      moveDays: ['2026-10-19'],
    });
    const {findByLabelText, findByText, queryByText} =
      await renderWithProviders(
        <MealPlanDetailView
          plan={makePlan()}
          inlineEditing={inlineEditing}
          {...handlers()}
        />,
      );
    // entry.day absent arm: the row carries no " · <day>" detail.
    expect(
      await findByLabelText('Move Test Recipe to another day'),
    ).toBeTruthy();
    expect(await findByText('Test Recipe')).toBeTruthy();
    expect(queryByText(/Test Recipe ·/)).toBeNull();
  });

  test('shows the no-other-days message when a selected move entry has no days to move to', async () => {
    const inlineEditing = makeInlineEditing({
      isMovePickerOpen: true,
      moveEntries: [
        {
          clientKey: 'meal:meal-1@2026-10-19',
          title: 'Sunday Dinner',
          day: '2026-10-19',
        },
      ],
      moveDays: [],
    });
    const {findByLabelText, findByText} = await renderWithProviders(
      <MealPlanDetailView
        plan={makePlan()}
        inlineEditing={inlineEditing}
        {...handlers()}
      />,
    );
    fireEvent.press(
      await findByLabelText('Move Sunday Dinner to another day'),
    );
    expect(await findByText('Move “Sunday Dinner” to…')).toBeTruthy();
    // moveDays.length === 0 arm of the step-two move picker.
    expect(await findByText('No other days in this plan.')).toBeTruthy();
  });
});
