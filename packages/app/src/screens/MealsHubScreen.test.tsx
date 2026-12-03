import React from 'react';
import {Linking} from 'react-native';
import {fireEvent, waitFor} from '@testing-library/react-native';

import {renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import {
  mealEditHref,
  mealHref,
  mealPlanEditHref,
  mealPlanHref,
} from '../lib/deepLinks';

import {MealsHubScreen} from './MealsHubScreen';

jest.mock('../lib/api');

const mockListMeals = eciperay.meals.list as jest.Mock;
const mockListPlans = eciperay.mealPlans.list as jest.Mock;
const mockDeleteMeal = eciperay.meals.delete as jest.Mock;
const mockDeletePlan = eciperay.mealPlans.delete as jest.Mock;
const mealId = '00000000-0000-4000-8000-000000000001';
const planId = '00000000-0000-4000-8000-000000000003';

// Rows and create actions are links since @spudly/ui 1.15.0 (#248):
// a press opens the deep-link href through Linking and the
// container's linking config routes it to the same screens the old
// callbacks navigated to. Deletes stay callbacks (actions never
// render in link form). The screen takes no navigation prop.
describe('MealsHubScreen', () => {
  beforeEach(() => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    mockDeleteMeal.mockImplementation(async () => {});
    mockDeletePlan.mockImplementation(async () => {});
    mockListMeals.mockResolvedValue([
      {
        id: mealId,
        userId: 'user-uuid-1',
        title: 'Sunday Dinner',
        notes: null,
        // 1 recipe + 1 direct ingredient (#498): the hub subtitle
        // labels recipes, so it must read recipeCount, not the
        // member total — the '1 recipe' assertions below fail on
        // memberCount.
        memberCount: 2,
        recipeCount: 1,
        nutrition: null,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]);
    mockListPlans.mockResolvedValue([
      {
        id: planId,
        userId: 'user-uuid-1',
        title: 'This week',
        notes: null,
        startsOn: null,
        endsOn: null,
        entryCount: 0,
        nutrition: null,
        goalProgress: null,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]);
  });

  test('opens on the Meal plans tab by default', async () => {
    const {findByLabelText, findByText} = await renderWithProviders(
      <MealsHubScreen />,
    );
    expect(await findByText('New meal plan')).toBeTruthy();
    expect(await findByLabelText('This week, 0 entries')).toBeTruthy();
  });

  test('renders plan date range and nutrition in hub subtitles', async () => {
    const nutrition = {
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
    };
    mockListMeals.mockResolvedValue([
      {
        id: mealId,
        userId: 'user-uuid-1',
        title: 'Sunday Dinner',
        notes: null,
        memberCount: 2,
        recipeCount: 1,
        nutrition,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]);
    mockListPlans.mockResolvedValue([
      {
        id: planId,
        userId: 'user-uuid-1',
        title: 'This week',
        notes: null,
        startsOn: '2026-01-01',
        endsOn: '2026-01-07',
        entryCount: 2,
        nutrition,
        goalProgress: null,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]);
    const {findByLabelText, findByRole} = await renderWithProviders(
      <MealsHubScreen />,
    );
    expect(
      await findByLabelText(
        'This week, 2 entries · 2026-01-01 – 2026-01-07 · 500 cal · 30g protein · 40g carbs · 35g net carbs · 10g fat · satiety 50',
      ),
    ).toBeTruthy();
    await fireEvent.press(await findByRole('tab', {name: 'Meals'}));
    expect(
      await findByLabelText(
        'Sunday Dinner, 1 recipe · 500 cal · 30g protein · 40g carbs · 35g net carbs · 10g fat · satiety 50',
      ),
    ).toBeTruthy();
  });

  test('renders meals from API', async () => {
    const {findByLabelText, findByRole, findByText} =
      await renderWithProviders(<MealsHubScreen />);
    // The page heading also reads 'Meals', so the tab is selected
    // by its tab role rather than by text.
    await fireEvent.press(await findByRole('tab', {name: 'Meals'}));
    expect(await findByLabelText('Sunday Dinner, 1 recipe')).toBeTruthy();
    expect(await findByText('New meal')).toBeTruthy();
  });

  test('opens deep links and deletes from both tabs', async () => {
    const {findByText, findByLabelText, findByRole, getByLabelText} =
      await renderWithProviders(<MealsHubScreen />);
    await fireEvent.press(await findByRole('tab', {name: 'Meals'}));
    await fireEvent.press(await findByLabelText('Sunday Dinner, 1 recipe'));
    expect(Linking.openURL).toHaveBeenCalledWith(mealHref(mealId));
    await fireEvent.press(getByLabelText('Delete Sunday Dinner'));
    await waitFor(() => {
      expect(mockDeleteMeal).toHaveBeenCalledWith(mealId);
    });

    await fireEvent.press(await findByText('Meal plans'));
    await fireEvent.press(await findByText('New meal plan'));
    expect(Linking.openURL).toHaveBeenCalledWith(mealPlanEditHref());
    await fireEvent.press(await findByLabelText('This week, 0 entries'));
    expect(Linking.openURL).toHaveBeenCalledWith(mealPlanHref(planId));
    // The plan row's delete carries its own accessible label, like
    // the meal row's (@spudly/ui 1.16.0 labeled TextActionCardRow's
    // trailing action; before that its text was the only handle).
    await fireEvent.press(getByLabelText('Delete This week'));
    await waitFor(() => {
      expect(mockDeletePlan).toHaveBeenCalledWith(planId);
    });
  });

  test('creates a new meal', async () => {
    const {findByRole, findByText} = await renderWithProviders(
      <MealsHubScreen />,
    );
    await fireEvent.press(await findByRole('tab', {name: 'Meals'}));
    await fireEvent.press(await findByText('New meal'));
    expect(Linking.openURL).toHaveBeenCalledWith(mealEditHref());
  });

  test('renders hub subtitles from the en-XA Lingui catalog (#465)', async () => {
    const {findByLabelText, findByRole} = await renderWithProviders(
      <MealsHubScreen />,
      {locale: 'en-XA'},
    );
    expect(await findByLabelText('This week, 0 entries~~')).toBeTruthy();
    await fireEvent.press(await findByRole('tab', {name: 'Meals'}));
    expect(await findByLabelText('Sunday Dinner, 1 recipe~')).toBeTruthy();
  });
});
