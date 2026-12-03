import {fireEvent} from '@testing-library/react-native';
import React from 'react';

import {renderWithProviders} from '../../__tests__/testUtils';

import {MealPlanEntryPicker} from './MealPlanEntryPicker';
import type {
  MealPlanPickerOption,
  MealPlanPickerRequest,
} from './useMealPlanInlineEditing';

/**
 * The MealPlanEntryPicker contract (#646, tranche 1; coverage #787
 * tranche A): one title per picker kind, the search field's labels
 * per kind, the searching / empty guidance states, and the option
 * rows' kind prefixes and select wiring. Pure props in, callbacks
 * out.
 */

const MEAL_OPTIONS: MealPlanPickerOption[] = [
  {kind: 'meal', id: 'meal-1', title: 'Sunday Dinner'},
];
const RECIPE_OPTIONS: MealPlanPickerOption[] = [
  {kind: 'recipe', id: 'recipe-1', title: 'Test Recipe', servings: 4},
];

const renderPicker = async (
  overrides: Partial<{
    request: MealPlanPickerRequest;
    searchText: string;
    isSearching: boolean;
    options: MealPlanPickerOption[];
  }> = {},
) => {
  const callbacks = {
    onSearchTextChange: jest.fn(),
    onSelect: jest.fn(),
    onClose: jest.fn(),
  };
  const utils = await renderWithProviders(
    <MealPlanEntryPicker
      request={overrides.request ?? {kind: 'meal', day: '2026-10-19'}}
      searchText={overrides.searchText ?? ''}
      onSearchTextChange={callbacks.onSearchTextChange}
      isSearching={overrides.isSearching ?? false}
      options={overrides.options ?? []}
      onSelect={callbacks.onSelect}
      onClose={callbacks.onClose}
    />,
  );
  return {...utils, ...callbacks};
};

describe('MealPlanEntryPicker', () => {
  test('meal kind: title, search labels, guidance, and option select', async () => {
    const {findByLabelText, findByPlaceholderText, findByText, onSelect} =
      await renderPicker({options: MEAL_OPTIONS});
    expect(await findByText('Add a meal to 2026-10-19')).toBeTruthy();
    expect(await findByPlaceholderText('Search meals…')).toBeTruthy();
    expect(await findByLabelText('Search meals to add')).toBeTruthy();
    expect(await findByText('Meal · Sunday Dinner')).toBeTruthy();
    fireEvent.press(await findByLabelText('Add Sunday Dinner'));
    expect(onSelect).toHaveBeenCalledWith(MEAL_OPTIONS[0]);
  });

  test('meal kind: empty options with no search text show the type-to-search guidance', async () => {
    const {findByText} = await renderPicker();
    expect(await findByText('Type to search your meals.')).toBeTruthy();
  });

  test('recipe kind: title, search labels, guidance, and option select', async () => {
    const {findByLabelText, findByPlaceholderText, findByText, onSelect} =
      await renderPicker({
        request: {kind: 'recipe', day: '2026-10-20'},
        options: RECIPE_OPTIONS,
      });
    expect(await findByText('Add a recipe to 2026-10-20')).toBeTruthy();
    expect(await findByPlaceholderText('Search recipes…')).toBeTruthy();
    expect(await findByLabelText('Search recipes to add')).toBeTruthy();
    expect(await findByText('Recipe · Test Recipe')).toBeTruthy();
    fireEvent.press(await findByLabelText('Add Test Recipe'));
    expect(onSelect).toHaveBeenCalledWith(RECIPE_OPTIONS[0]);
  });

  test('recipe kind: empty options with no search text show the recipe guidance', async () => {
    const {findByText} = await renderPicker({
      request: {kind: 'recipe', day: '2026-10-20'},
    });
    expect(await findByText('Type to search recipes.')).toBeTruthy();
  });

  test('recipe-to-meal kind: title names the meal', async () => {
    const {findByText} = await renderPicker({
      request: {
        kind: 'recipeToMeal',
        mealId: 'meal-1',
        mealTitle: 'Sunday Dinner',
      },
      options: RECIPE_OPTIONS,
    });
    expect(await findByText('Add a recipe to Sunday Dinner')).toBeTruthy();
    expect(await findByText('Recipe · Test Recipe')).toBeTruthy();
  });

  test('empty options with search text show the no-matches message', async () => {
    const {findByText} = await renderPicker({searchText: 'zzz'});
    expect(await findByText('No matches found.')).toBeTruthy();
  });

  test('whitespace-only search text still shows the guidance, not no-matches', async () => {
    const {findByText, queryByText} = await renderPicker({
      searchText: '   ',
    });
    expect(await findByText('Type to search your meals.')).toBeTruthy();
    expect(queryByText('No matches found.')).toBeNull();
  });

  test('searching shows the searching line and suppresses the empty message', async () => {
    const {findByText, queryByText} = await renderPicker({
      isSearching: true,
      searchText: 'sun',
    });
    expect(await findByText('Searching…')).toBeTruthy();
    expect(queryByText('No matches found.')).toBeNull();
  });

  test('search input reports changes and cancel closes', async () => {
    const {findByLabelText, onClose, onSearchTextChange} =
      await renderPicker({options: MEAL_OPTIONS});
    fireEvent.changeText(
      await findByLabelText('Search meals to add'),
      'sunday',
    );
    expect(onSearchTextChange).toHaveBeenCalledWith('sunday');
    fireEvent.press(await findByLabelText('Cancel adding'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
