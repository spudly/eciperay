import React from 'react';
import {Linking} from 'react-native';
import {fireEvent, waitFor} from '@testing-library/react-native';

import {
  makeRecipeVersionDetail,
  VERSION_ID,
} from '../__tests__/fixtures/recipe';
import {makeStackProps, renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import {recipeHref} from '../lib/deepLinks';
import type {RecipesStackParamList} from '../navigation/types';

import {EditVersionScreen} from './EditVersionScreen';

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

const mockGet = eciperay.versions.get as jest.Mock;
const mockPut = eciperay.versions.put as jest.Mock;
const mockListTags = eciperay.tags.list as jest.Mock;
const mockNavigate = jest.fn();
const stackProps = makeStackProps<RecipesStackParamList, 'EditVersion'>(
  'EditVersion',
  {recipeId: 'recipe-uuid-1', versionId: VERSION_ID},
  {navigate: mockNavigate},
);

describe('EditVersionScreen', () => {
  beforeEach(() => {
    mockGet.mockResolvedValue(
      makeRecipeVersionDetail({derivedRole: 'draft', isEditable: true}),
    );
    mockPut.mockResolvedValue(makeRecipeVersionDetail());
    mockListTags.mockResolvedValue([]);
  });

  test('loads draft version and saves', async () => {
    const {findByText, getByText} = await renderWithProviders(
      <EditVersionScreen {...stackProps} />,
    );
    expect(await findByText('Edit Draft (v1)')).toBeTruthy();
    await fireEvent.press(getByText('Save Draft'));
    await waitFor(() => {
      expect(mockPut).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('RecipeDetail', {
        recipeId: 'recipe-uuid-1',
        versionId: VERSION_ID,
      });
    });
  });

  test('names the edit via the edit-name field and saves it as the change summary (#610)', async () => {
    mockGet.mockResolvedValue(
      makeRecipeVersionDetail({
        derivedRole: 'draft',
        isEditable: true,
        changeSummary: 'Less sugar',
      }),
    );
    const {findByLabelText, findByText, getByText} =
      await renderWithProviders(<EditVersionScreen {...stackProps} />);
    const nameField = await findByLabelText('Edit name (optional)');
    expect(
      await findByText(
        'For version history only — this name is not part of the public recipe.',
      ),
    ).toBeTruthy();
    await fireEvent.changeText(nameField, 'Even less sugar');
    await fireEvent.press(getByText('Save Draft'));
    await waitFor(() => {
      expect(mockPut).toHaveBeenCalledWith(
        'recipe-uuid-1',
        VERSION_ID,
        expect.objectContaining({changeSummary: 'Even less sugar'}),
      );
    });
  });

  test('shows change summary for drafts', async () => {
    mockGet.mockResolvedValue(
      makeRecipeVersionDetail({
        derivedRole: 'draft',
        isEditable: true,
        changeSummary: 'Less sugar',
      }),
    );
    const {findByText} = await renderWithProviders(
      <EditVersionScreen {...stackProps} />,
    );
    expect(await findByText('Less sugar')).toBeTruthy();
  });

  test('loads parent version for draft diffs', async () => {
    mockGet.mockImplementation((_recipeId: string, id: string) => {
      if (id === 'parent-1') {
        return Promise.resolve(
          makeRecipeVersionDetail({id: 'parent-1', versionNumber: 1}),
        );
      }
      return Promise.resolve(
        makeRecipeVersionDetail({
          derivedRole: 'draft',
          isEditable: true,
          derivedFromVersionId: 'parent-1',
          versionNumber: 2,
        }),
      );
    });
    const {findByText} = await renderWithProviders(
      <EditVersionScreen {...stackProps} />,
    );
    expect(await findByText('Edit Draft (v2)')).toBeTruthy();
    expect(mockGet).toHaveBeenCalledWith('recipe-uuid-1', 'parent-1');
  });

  test('shows import review banner for import review drafts', async () => {
    mockGet.mockImplementation((_recipeId: string, id: string) => {
      if (id === 'parent-1') {
        return Promise.resolve(
          makeRecipeVersionDetail({id: 'parent-1', versionNumber: 1}),
        );
      }
      return Promise.resolve(
        makeRecipeVersionDetail({
          derivedRole: 'draft',
          isEditable: true,
          derivedFromVersionId: 'parent-1',
          versionNumber: 2,
          createdVia: 'import_review',
        }),
      );
    });
    const {findByText} = await renderWithProviders(
      <EditVersionScreen {...stackProps} />,
    );
    expect(
      await findByText(/Editing draft \(v2\) based on imported v1/),
    ).toBeTruthy();
  });

  test('hides import review banner when parent version is unavailable', async () => {
    mockGet.mockResolvedValue(
      makeRecipeVersionDetail({
        derivedRole: 'draft',
        isEditable: true,
        createdVia: 'import_review',
        derivedFromVersionId: null,
      }),
    );
    const {findByText, queryByText} = await renderWithProviders(
      <EditVersionScreen {...stackProps} />,
    );
    expect(await findByText('Edit Draft (v1)')).toBeTruthy();
    expect(queryByText(/based on imported/)).toBeNull();
  });

  test('shows error for non-editable version', async () => {
    mockGet.mockResolvedValue(
      makeRecipeVersionDetail({derivedRole: 'active', isEditable: false}),
    );
    const {findByText} = await renderWithProviders(
      <EditVersionScreen {...stackProps} />,
    );
    expect(
      await findByText('This version can no longer be edited.'),
    ).toBeTruthy();
    await fireEvent.press(await findByText('Back to recipe'));
    // The back control is an href now (#248): the press opens the
    // recipe's deep link through Linking.
    expect(Linking.openURL).toHaveBeenCalledWith(recipeHref('recipe-uuid-1'));
  });
});
