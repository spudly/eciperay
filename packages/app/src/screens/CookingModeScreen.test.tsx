import React from 'react';
import {fireEvent, waitFor} from '@testing-library/react-native';

import {
  makeCookLog,
  makeRecipeDetail,
  makeRecipeVersionDetail,
  VERSION_ID,
} from '../__tests__/fixtures/recipe';
import {makeStackProps, renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import type {RecipesStackParamList} from '../navigation/types';

import {CookingModeScreen} from './CookingModeScreen';

jest.mock('../lib/api');

const mockGet = eciperay.recipes.get as jest.Mock;
const mockGetVersion = eciperay.versions.get as jest.Mock;
const mockCreateCookLog = eciperay.cookLogs.create as jest.Mock;
const mockGoBack = jest.fn();
const stackProps = makeStackProps<RecipesStackParamList, 'CookingMode'>(
  'CookingMode',
  {recipeId: 'recipe-uuid-1', versionId: VERSION_ID},
  {goBack: mockGoBack},
);

describe('CookingModeScreen', () => {
  beforeEach(() => {
    mockGet.mockResolvedValue(makeRecipeDetail());
    mockCreateCookLog.mockResolvedValue(makeCookLog());
  });

  test('renders first instruction step', async () => {
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...stackProps} />,
    );
    expect(await findByText('Mix dry ingredients')).toBeTruthy();
  });

  test('uses recipe version when versionId param is omitted', async () => {
    const propsWithoutVersion = makeStackProps<
      RecipesStackParamList,
      'CookingMode'
    >('CookingMode', {recipeId: 'recipe-uuid-1'}, {goBack: mockGoBack});
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...propsWithoutVersion} />,
    );
    expect(await findByText('Mix dry ingredients')).toBeTruthy();
  });

  test('renders no cooking controls before the recipe loads', async () => {
    // Regression (#247): with no versionId route param, versionId is empty
    // until the recipe resolves — the Done path and the cook log form must
    // not be reachable in that window, or a submit posts to an
    // empty-version URL and the cook log is silently lost.
    mockGet.mockReturnValue(new Promise(() => undefined));
    const propsWithoutVersion = makeStackProps<
      RecipesStackParamList,
      'CookingMode'
    >('CookingMode', {recipeId: 'recipe-uuid-1'}, {goBack: mockGoBack});
    const {queryByText} = await renderWithProviders(
      <CookingModeScreen {...propsWithoutVersion} />,
    );
    expect(queryByText('Done')).toBeNull();
    expect(queryByText('How did it go?')).toBeNull();
  });

  test('advances to next step', async () => {
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...stackProps} />,
    );
    await findByText('Mix dry ingredients');
    await fireEvent.press(await findByText('Next →'));
    expect(await findByText('Bake at 350°F')).toBeTruthy();
  });

  test('banners the section heading on its steps and never stops on the heading (#896)', async () => {
    const base = makeRecipeDetail();
    mockGet.mockResolvedValue({
      ...base,
      instructions: [
        {
          id: 'ins-h',
          recipeVersionId: VERSION_ID,
          stepNumber: 1,
          kind: 'heading',
          title: null,
          body: 'For the crust',
          estimatedDurationMin: null,
          ingredientReferences: [],
        },
        {...base.instructions[0]!, stepNumber: 2},
        {...base.instructions[1]!, stepNumber: 3},
      ],
    });
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...stackProps} />,
    );
    // The first stop is the first step, bannered with its section.
    expect(await findByText('Mix dry ingredients')).toBeTruthy();
    expect(await findByText('For the crust')).toBeTruthy();
    await fireEvent.press(await findByText('Next →'));
    expect(await findByText('Bake at 350°F')).toBeTruthy();
    expect(await findByText('For the crust')).toBeTruthy();
    // Two step rows only: Next at the last step stays put.
    await fireEvent.press(await findByText('Next →'));
    expect(await findByText('Bake at 350°F')).toBeTruthy();
  });

  test('goes to previous step', async () => {
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...stackProps} />,
    );
    await findByText('Mix dry ingredients');
    await fireEvent.press(await findByText('Next →'));
    await fireEvent.press(await findByText('← Back'));
    expect(await findByText('Mix dry ingredients')).toBeTruthy();
  });

  test('renders ingredients heading and cook-log placeholder from the en-XA Lingui catalog (#465)', async () => {
    const {findByText, findByPlaceholderText} = await renderWithProviders(
      <CookingModeScreen {...stackProps} />,
      {locale: 'en-XA'},
    );
    expect(await findByText('Ingredients (4 servings)~')).toBeTruthy();
    await fireEvent.press(await findByText('Done'));
    expect(
      await findByPlaceholderText('Notes from this cook — what worked, what to change next time (optional)~'),
    ).toBeTruthy();
  });

  test('renders scaled ingredients heading from the en-XA Lingui catalog (#465)', async () => {
    const scaledProps = makeStackProps<RecipesStackParamList, 'CookingMode'>(
      'CookingMode',
      {recipeId: 'recipe-uuid-1', versionId: VERSION_ID, servings: 8},
      {goBack: mockGoBack},
    );
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...scaledProps} />,
      {locale: 'en-XA'},
    );
    expect(
      await findByText('Ingredients (scaled to 8 servings)~'),
    ).toBeTruthy();
  });

  test('shows scaled ingredients when servings are provided', async () => {
    const scaledProps = makeStackProps<RecipesStackParamList, 'CookingMode'>(
      'CookingMode',
      {recipeId: 'recipe-uuid-1', versionId: VERSION_ID, servings: 8},
      {goBack: mockGoBack},
    );
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...scaledProps} />,
    );
    expect(await findByText('4 cups Flour')).toBeTruthy();
    expect(await findByText(/scaled to 8 servings/)).toBeTruthy();
  });

  test('shows only the active step’s ingredients when steps carry references (#643)', async () => {
    const base = makeRecipeDetail();
    mockGet.mockResolvedValue(
      makeRecipeDetail({
        instructions: base.instructions.map((instruction, index) => ({
          ...instruction,
          ingredientReferences: [index === 0 ? 'i-1' : 'i-2'],
        })),
      }),
    );
    const {findByText, queryByText} = await renderWithProviders(
      <CookingModeScreen {...stackProps} />,
    );
    expect(await findByText('Mix dry ingredients')).toBeTruthy();
    expect(await findByText('For this step')).toBeTruthy();
    expect(await findByText('2 cups Flour')).toBeTruthy();
    expect(queryByText('Salt')).toBeNull();
    await fireEvent.press(await findByText('Next →'));
    expect(await findByText('Bake at 350°F')).toBeTruthy();
    expect(await findByText('Salt')).toBeTruthy();
    expect(queryByText('2 cups Flour')).toBeNull();
  });

  test('shows cook log form on Done press', async () => {
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...stackProps} />,
    );
    await fireEvent.press(await findByText('Done'));
    expect(await findByText('How did it go?')).toBeTruthy();
  });

  test('skips cook log and goes back', async () => {
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...stackProps} />,
    );
    await fireEvent.press(await findByText('Done'));
    await fireEvent.press(await findByText('Skip'));
    await waitFor(() => {
      expect(mockGoBack).toHaveBeenCalled();
    });
  });

  test('saves cook log and goes back', async () => {
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...stackProps} />,
    );
    await fireEvent.press(await findByText('Done'));
    await fireEvent.press(await findByText('Save'));
    await waitFor(() => {
      expect(mockCreateCookLog).toHaveBeenCalledWith(
        'recipe-uuid-1',
        VERSION_ID,
        expect.objectContaining({notes: null}),
      );
      expect(mockGoBack).toHaveBeenCalled();
    });
  });

  test('loads alternate version instructions when version differs', async () => {
    const alternateVersionId = 'version-uuid-2';
    mockGetVersion.mockResolvedValue(
      makeRecipeVersionDetail({
        id: alternateVersionId,
        instructions: [
          {
            id: 's-1',
            recipeVersionId: alternateVersionId,
            stepNumber: 1,
            kind: 'step',
            title: null,
            body: 'Alternate step',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
        ],
      }),
    );
    const alternateProps = makeStackProps<RecipesStackParamList, 'CookingMode'>(
      'CookingMode',
      {recipeId: 'recipe-uuid-1', versionId: alternateVersionId},
      {goBack: mockGoBack},
    );
    const {findByText} = await renderWithProviders(
      <CookingModeScreen {...alternateProps} />,
    );
    expect(await findByText('Alternate step')).toBeTruthy();
    expect(mockGetVersion).toHaveBeenCalledWith(
      'recipe-uuid-1',
      alternateVersionId,
    );
  });
});
