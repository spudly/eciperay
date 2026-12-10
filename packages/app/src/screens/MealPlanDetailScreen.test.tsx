import React from 'react';
import {fireEvent} from '@testing-library/react-native';
import {Linking} from 'react-native';

import {makeStackProps, renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import {
  mealHref,
  mealPlanEditHref,
  profileHref,
  recipeHref,
  shoppingListHref,
} from '../lib/deepLinks';
import type {MealsStackParamList} from '../navigation/types';

import {MealPlanDetailScreen} from './MealPlanDetailScreen';

jest.mock('../lib/api');

const mockGet = eciperay.mealPlans.get as jest.Mock;
const mockMealsGet = eciperay.meals.get as jest.Mock;
const mockMealsList = eciperay.meals.list as jest.Mock;
const planId = '00000000-0000-4000-8000-000000000003';
const mealId = '00000000-0000-4000-8000-000000000001';
const recipeId = '00000000-0000-4000-8000-000000000002';
const mockNavigate = jest.fn();
const mockParentNavigate = jest.fn();
const stackProps = makeStackProps<MealsStackParamList, 'MealPlanDetail'>(
  'MealPlanDetail',
  {planId},
  {navigate: mockNavigate, getParent: () => ({navigate: mockParentNavigate})},
);

describe('MealPlanDetailScreen', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    mockParentNavigate.mockReset();
    mockMealsList.mockResolvedValue([]);
    // Inline editing (#646 tranche 1) loads each meal entry's detail
    // for its member list; an unmocked get returns undefined, which
    // React Query rejects ("Query data cannot be undefined").
    mockMealsGet.mockResolvedValue({
      id: mealId,
      userId: 'user-uuid-1',
      title: 'Sunday Dinner',
      notes: null,
      memberCount: 1,
      recipeCount: 1,
      nutrition: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      members: [
        {
          recipeId,
          sortOrder: 0,
          servingsToCook: 4,
          servingsToEat: 4,
          title: 'Test Recipe',
          imageUrl: null,
          recipeServings: 4,
          accessLost: false,
          satietyScore: null,
          nutritionStatus: null,
          calories: null,
          proteinG: null,
          carbsG: null,
          fatG: null,
        },
      ],
      ingredients: [],
    });
    mockGet.mockResolvedValue({
      id: planId,
      userId: 'user-uuid-1',
      title: 'This week',
      notes: null,
      startsOn: null,
      endsOn: null,
      entryCount: 2,
      nutrition: {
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
        perDay: null,
      },
      goalProgress: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      entries: [
        {
          type: 'meal',
          id: 'entry-meal',
          mealId,
          sortOrder: 0,
          quantity: 1,
          day: null,
          title: 'Sunday Dinner',
          memberCount: 1,
          recipeCount: 1,
          nutrition: null,
        },
        {
          type: 'recipe',
          id: 'entry-recipe',
          recipeId,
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
    });
  });

  test('renders plan detail', async () => {
    const {findByText} = await renderWithProviders(
      <MealPlanDetailScreen {...stackProps} />,
    );
    expect(await findByText('This week')).toBeTruthy();
    expect(await findByText('Shopping list')).toBeTruthy();
  });

  test('opens the move picker from the move-an-entry action', async () => {
    const {findByLabelText} = await renderWithProviders(
      <MealPlanDetailScreen {...stackProps} />,
    );
    await fireEvent.press(
      await findByLabelText('Move an entry to another day'),
    );
    // The picker lists the plan's entries as move candidates.
    expect(
      await findByLabelText('Move Sunday Dinner to another day'),
    ).toBeTruthy();
    expect(
      await findByLabelText('Move Test Recipe to another day'),
    ).toBeTruthy();
  });

  test('opens the entry picker from a day add-meal action', async () => {
    // A dated plan gives the page day groups, which carry the
    // per-day Add actions (an undated plan has no day to add to).
    const dated = await (mockGet as jest.Mock).getMockImplementation()?.();
    mockGet.mockResolvedValue({
      ...dated,
      startsOn: '2026-01-01',
      endsOn: '2026-01-07',
      entries: dated.entries.map((entry: {day: string | null}) => ({
        ...entry,
        day: '2026-01-03',
      })),
    });
    const {findAllByText, findByPlaceholderText} = await renderWithProviders(
      <MealPlanDetailScreen {...stackProps} />,
    );
    const addMealButtons = await findAllByText('Add meal');
    await fireEvent.press(addMealButtons[0]);
    expect(await findByPlaceholderText('Search meals…')).toBeTruthy();
  });

  // Navigation crosses into the DS page as deep-link hrefs (#248):
  // a press opens the URL through Linking and the container's
  // linking config routes it to the same screens.
  test('opens deep links for the navigation actions', async () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const {findByText, findByLabelText, findAllByLabelText} =
      await renderWithProviders(<MealPlanDetailScreen {...stackProps} />);
    await fireEvent.press(await findByText('Edit'));
    expect(Linking.openURL).toHaveBeenCalledWith(mealPlanEditHref(planId));
    await fireEvent.press(await findByText('Shopping list'));
    expect(Linking.openURL).toHaveBeenCalledWith(shoppingListHref(planId));
    await fireEvent.press(await findByLabelText('Sunday Dinner'));
    expect(Linking.openURL).toHaveBeenCalledWith(mealHref(mealId));
    // @spudly/ui 17.2 entry/member rows carry the plain title as
    // their label, so the meal's Test Recipe member row and the
    // standalone recipe entry share the label — both link to the
    // same recipe, so pressing the first is representative.
    const recipeLinks = await findAllByLabelText('Test Recipe');
    await fireEvent.press(recipeLinks[0]!);
    expect(Linking.openURL).toHaveBeenCalledWith(
      recipeHref({id: recipeId, title: 'Test Recipe'}),
    );
    await fireEvent.press(await findByText('Set nutrition goals'));
    expect(Linking.openURL).toHaveBeenCalledWith(profileHref);
  });
});
