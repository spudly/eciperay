import React from 'react';
import {act, fireEvent, waitFor} from '@testing-library/react-native';

import {makeRecipeDetail} from '../__tests__/fixtures/recipe';
import {makeStackProps, renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import type {RecipesStackParamList} from '../navigation/types';

import {EditRecipeScreen} from './EditRecipeScreen';

jest.mock('../lib/api');
jest.mock('../lib/supabase', () => ({supabase: {}}));

jest.mock('@eciperay/client', () => {
  const actual = jest.requireActual('@eciperay/client');
  return {
    ...actual,
    useAuth: jest.fn(() => ({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    })),
    uploadRecipeImageFromBase64: jest.fn(),
  };
});

const mockGet = eciperay.recipes.get as jest.Mock;
const mockPut = eciperay.recipes.put as jest.Mock;
const mockListTags = eciperay.tags.list as jest.Mock;
const mockNavigate = jest.fn();
const stackProps = makeStackProps<RecipesStackParamList, 'EditRecipe'>(
  'EditRecipe',
  {recipeId: 'recipe-uuid-1'},
  {navigate: mockNavigate},
);

describe('EditRecipeScreen', () => {
  beforeEach(() => {
    mockGet.mockResolvedValue(makeRecipeDetail());
    mockPut.mockResolvedValue(makeRecipeDetail());
    mockListTags.mockResolvedValue([]);
  });

  test('loads recipe and saves changes', async () => {
    const {findByText, getByText} = await renderWithProviders(
      <EditRecipeScreen {...stackProps} />,
    );
    expect(await findByText('Edit Recipe')).toBeTruthy();
    await fireEvent.press(getByText('Save Changes'));
    await waitFor(() => {
      expect(mockPut).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('RecipeDetail', {
        recipeId: 'recipe-uuid-1',
      });
    });
  });

  test('renders the form with no locked banner (#1106)', async () => {
    const {findByText, queryByText} = await renderWithProviders(
      <EditRecipeScreen {...stackProps} />,
    );
    expect(await findByText('Edit Recipe')).toBeTruthy();
    expect(queryByText(/locked on the active version/)).toBeNull();
    expect(queryByText(/Create a draft/)).toBeNull();
  });

  test('renders nothing while the recipe is fetching (#667)', async () => {
    jest.useFakeTimers();
    mockGet.mockImplementation(
      () =>
        new Promise(() => {
          /* never resolves */
        }),
    );
    const {queryByLabelText, queryByText} = await renderWithProviders(
      <EditRecipeScreen {...stackProps} />,
    );

    // No local spinner gate anymore: the DS EditRecipePage shell has
    // no `loading` prop, so the screen renders nothing while loading.
    expect(queryByLabelText('Loading')).toBeNull();

    await act(() => {
      jest.advanceTimersByTime(100);
    });

    expect(queryByLabelText('Loading')).toBeNull();
    expect(queryByText('Save Changes')).toBeNull();
    jest.useRealTimers();
  });
});
