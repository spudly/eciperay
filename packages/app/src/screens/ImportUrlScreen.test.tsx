import React from 'react';
import {fireEvent, waitFor} from '@testing-library/react-native';

import {makeRecipeDetail} from '../__tests__/fixtures/recipe';
import {makeStackProps, renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import type {AddStackParamList} from '../navigation/types';

import {ImportUrlScreen} from './ImportUrlScreen';

jest.mock('../lib/api');

const mockImportUrl = eciperay.import.importUrl as jest.Mock;
const mockNavigate = jest.fn();
const stackProps = makeStackProps<AddStackParamList, 'ImportUrl'>(
  'ImportUrl',
  undefined,
  {navigate: mockNavigate},
);

describe('ImportUrlScreen', () => {
  test('does not import when URL is empty', async () => {
    const {getByText} = await renderWithProviders(
      <ImportUrlScreen {...stackProps} />,
    );
    await fireEvent.press(getByText('Import'));
    expect(mockImportUrl).not.toHaveBeenCalled();
  });

  test('imports URL and navigates to review', async () => {
    mockImportUrl.mockResolvedValue(makeRecipeDetail({id: 'imported-1'}));
    const {getByPlaceholderText, getByText} = await renderWithProviders(
      <ImportUrlScreen {...stackProps} />,
    );
    await fireEvent.changeText(
      getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await fireEvent.press(getByText('Import'));
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('ImportReview', {
        recipeId: 'imported-1',
      });
    });
  });

  test('pre-loads a shared URL from route params and imports it (#749)', async () => {
    mockImportUrl.mockResolvedValue(makeRecipeDetail({id: 'imported-shared'}));
    const sharedProps = makeStackProps<AddStackParamList, 'ImportUrl'>(
      'ImportUrl',
      {sharedUrl: 'https://example.com/shared-recipe'},
      {navigate: mockNavigate},
    );
    const {getByDisplayValue, getByText} = await renderWithProviders(
      <ImportUrlScreen {...sharedProps} />,
    );
    expect(getByDisplayValue('https://example.com/shared-recipe')).toBeTruthy();
    await fireEvent.press(getByText('Import'));
    await waitFor(() => {
      expect(mockImportUrl).toHaveBeenCalledWith(
        'https://example.com/shared-recipe',
        {allowDuplicate: false},
      );
    });
  });

  test('resubmits with allowDuplicate after a duplicate warning (#296)', async () => {
    const duplicateError = new Error('That recipe already exists') as Error & {
      code?: string;
    };
    duplicateError.code = 'duplicate_recipe';
    mockImportUrl
      .mockRejectedValueOnce(duplicateError)
      .mockResolvedValue(makeRecipeDetail({id: 'imported-copy'}));
    const {getByPlaceholderText, getByText, findByText} =
      await renderWithProviders(<ImportUrlScreen {...stackProps} />);
    await fireEvent.changeText(
      getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await fireEvent.press(getByText('Import'));
    expect(await findByText('That recipe already exists')).toBeTruthy();
    // Re-entering the same URL must not clear the duplicate warning:
    // the resubmit still carries allowDuplicate.
    await fireEvent.changeText(
      getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await fireEvent.press(getByText('Import'));
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('ImportReview', {
        recipeId: 'imported-copy',
      });
    });
    expect(mockImportUrl).toHaveBeenNthCalledWith(
      2,
      'https://example.com/recipe',
      {allowDuplicate: true},
    );
  });

  test('shows the generic error from the en-XA Lingui catalog on non-Error failure (#465)', async () => {
    mockImportUrl.mockRejectedValue('nope');
    const {getByPlaceholderText, getByText, findByText} =
      await renderWithProviders(<ImportUrlScreen {...stackProps} />, {
        locale: 'en-XA',
      });
    await fireEvent.changeText(
      getByPlaceholderText('https://example.com/recipe'),
      'https://bad.com',
    );
    await fireEvent.press(getByText('Import'));
    expect(await findByText('Import failed~')).toBeTruthy();
  });

  test('shows human copy, never the raw path, on a network failure (#1336)', async () => {
    mockImportUrl.mockRejectedValue(
      Object.assign(new Error('Network error: /recipes/import/url'), {
        code: 'network_error',
        status: 0,
      }),
    );
    const {getByPlaceholderText, getByText, findByText, queryByText} =
      await renderWithProviders(<ImportUrlScreen {...stackProps} />);
    await fireEvent.changeText(
      getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await fireEvent.press(getByText('Import'));
    expect(
      await findByText(/couldn't reach the server to import that recipe/),
    ).toBeTruthy();
    expect(queryByText(/Network error: \/recipes\/import\/url/)).toBeNull();
  });

  test('shows generic error on non-Error failure', async () => {
    mockImportUrl.mockRejectedValue('nope');
    const {getByPlaceholderText, getByText, findByText} =
      await renderWithProviders(<ImportUrlScreen {...stackProps} />);
    await fireEvent.changeText(
      getByPlaceholderText('https://example.com/recipe'),
      'https://bad.com',
    );
    await fireEvent.press(getByText('Import'));
    expect(await findByText('Import failed')).toBeTruthy();
  });

  test('shows error on failure', async () => {
    mockImportUrl.mockRejectedValue(new Error('Import failed'));
    const {getByPlaceholderText, getByText, findByText} =
      await renderWithProviders(<ImportUrlScreen {...stackProps} />);
    await fireEvent.changeText(
      getByPlaceholderText('https://example.com/recipe'),
      'https://bad.com',
    );
    await fireEvent.press(getByText('Import'));
    expect(await findByText('Import failed')).toBeTruthy();
  });
});
