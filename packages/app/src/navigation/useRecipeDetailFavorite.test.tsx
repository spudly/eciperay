// The native slim-bar favorite plumbing (#881): the saved list
// decides the favorite state for the RecipeDetail recipe, the
// press saves/unsaves through the discovery API, and a
// signed-out press goes to the caller's sign-in path instead —
// mirroring the web shell's AppShell.favorite.test.tsx cases.
import {QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook, waitFor} from '@testing-library/react-native';
import type {ReactNode} from 'react';

import {makeQueryClient} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';

import {useRecipeDetailFavorite} from './useRecipeDetailFavorite';

jest.mock('../lib/api');

const mockUseAuth = jest.fn(
  (): {session: {user: {id: string}} | null; isLoading: boolean} => ({
    session: {user: {id: 'user-1'}},
    isLoading: false,
  }),
);

jest.mock('@eciperay/client', () => ({
  ...jest.requireActual('@eciperay/client'),
  useAuth: () => mockUseAuth(),
}));

const mockListSaved = eciperay.discovery.listSaved as jest.Mock;
const mockSave = eciperay.discovery.save as jest.Mock;
const mockUnsave = eciperay.discovery.unsave as jest.Mock;

const renderFavorite = async (
  recipeId: string | null,
  onSignInRequired: () => void = jest.fn(),
) => {
  const client = makeQueryClient();
  const wrapper = ({children}: {children: ReactNode}) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const utils = await renderHook(
    () => useRecipeDetailFavorite(recipeId, onSignInRequired),
    {wrapper},
  );
  return {...utils, onSignInRequired};
};

describe('useRecipeDetailFavorite (#881)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    });
    mockListSaved.mockResolvedValue([]);
    mockSave.mockResolvedValue({});
    mockUnsave.mockResolvedValue(undefined);
  });

  test('reflects the saved state from the saved list and unsaves on press', async () => {
    mockListSaved.mockResolvedValue([{recipeId: 'recipe-1'}]);
    const {result} = await renderFavorite('recipe-1');

    await waitFor(() => {
      expect(result.current.isFavorite).toBe(true);
    });
    await act(async () => {
      result.current.onPress();
    });

    await waitFor(() => {
      expect(mockUnsave).toHaveBeenCalledWith('recipe-1');
    });
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('saves on press when the recipe is not yet saved', async () => {
    const {result} = await renderFavorite('recipe-2');

    await waitFor(() => {
      expect(mockListSaved).toHaveBeenCalled();
    });
    expect(result.current.isFavorite).toBe(false);
    await act(async () => {
      result.current.onPress();
    });

    await waitFor(() => {
      expect(mockSave).toHaveBeenCalledWith('recipe-2');
    });
    expect(mockUnsave).not.toHaveBeenCalled();
  });

  test('sends a signed-out viewer to sign-in instead of saving', async () => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    const onSignInRequired = jest.fn();
    const {result} = await renderFavorite('recipe-1', onSignInRequired);

    await act(async () => {
      result.current.onPress();
    });

    expect(onSignInRequired).toHaveBeenCalledTimes(1);
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockUnsave).not.toHaveBeenCalled();
    expect(mockListSaved).not.toHaveBeenCalled();
  });

  test('stays inert with no detail recipe', async () => {
    const {result} = await renderFavorite(null);

    expect(result.current.isFavorite).toBe(false);
    await act(async () => {
      result.current.onPress();
    });

    expect(mockSave).not.toHaveBeenCalled();
    expect(mockUnsave).not.toHaveBeenCalled();
    expect(mockListSaved).not.toHaveBeenCalled();
  });
});
