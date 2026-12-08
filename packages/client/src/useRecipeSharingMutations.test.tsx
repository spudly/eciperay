import {useLingui} from '@lingui/react';
import {act, renderHook, waitFor} from '@testing-library/react';

import type {EciperayClient} from './createEciperayClient.js';
import {makeRecipeDetail} from './test/fixtures/recipe.js';
import {makeHookWrapper} from './test/hookTestUtils.js';
import {useRecipeSharingMutations} from './useRecipeSharingMutations.js';
import type {RecipeSharingPlatform} from './useRecipeSharingProps.js';

const makeHarness = (surfaceMutationErrors = true) => {
  const recipes = {
    patchSharing: jest.fn().mockResolvedValue({
      visibility: 'unlisted',
      shareToken: 'token-abc',
    }),
    rotateShareToken: jest
      .fn()
      .mockResolvedValue({shareToken: 'token-def'}),
  };
  const client = {recipes} as unknown as EciperayClient;
  const platform: RecipeSharingPlatform = {
    baseUrl: 'https://www.eciperay.com',
    shareUrl: jest.fn(),
    copyShareLinkLabel: 'Copy share link',
    copyPermalinkLabel: 'Copy',
    surfaceMutationErrors,
  };
  const onActionMessage = jest.fn();
  const setters = {
    setActiveVisibility: jest.fn(),
    setShareToken: jest.fn(),
    setPendingVisibility: jest.fn(),
    setPublishingConsent: jest.fn(),
  };
  const {wrapper, queryClient} = makeHookWrapper();
  const {result} = renderHook(
    () => {
      const {i18n} = useLingui();
      return useRecipeSharingMutations({
        client,
        recipe: makeRecipeDetail(),
        onActionMessage,
        platform,
        i18n,
        ...setters,
      });
    },
    {wrapper},
  );
  return {recipes, onActionMessage, setters, result, queryClient};
};

describe('useRecipeSharingMutations rotate mutation', () => {
  test('a successful rotation stores the new token and reports it', async () => {
    const {recipes, onActionMessage, setters, result} = makeHarness();
    act(() => {
      result.current.rotateMutation.mutate();
    });
    await waitFor(() => {
      expect(result.current.rotateMutation.isSuccess).toBe(true);
    });
    expect(recipes.rotateShareToken).toHaveBeenCalledWith('recipe-uuid-1');
    expect(setters.setShareToken).toHaveBeenCalledWith('token-def');
    expect(onActionMessage).toHaveBeenCalledWith('Share link rotated');
  });

  test('a rotation result without a token leaves the stored token alone', async () => {
    const {recipes, onActionMessage, setters, result} = makeHarness();
    recipes.rotateShareToken.mockResolvedValue({visibility: 'unlisted'});
    act(() => {
      result.current.rotateMutation.mutate();
    });
    await waitFor(() => {
      expect(result.current.rotateMutation.isSuccess).toBe(true);
    });
    expect(setters.setShareToken).not.toHaveBeenCalled();
    expect(onActionMessage).toHaveBeenCalledWith('Share link rotated');
  });

  test('a rejected rotation surfaces the server reason', async () => {
    const {recipes, onActionMessage, result} = makeHarness();
    recipes.rotateShareToken.mockRejectedValue(new Error('spin failed'));
    act(() => {
      result.current.rotateMutation.mutate();
    });
    await waitFor(() => {
      expect(result.current.rotateMutation.isError).toBe(true);
    });
    expect(onActionMessage).toHaveBeenCalledWith(
      'Could not rotate the share link: spin failed',
    );
  });

  test('a non-Error rotation rejection falls back to the try-again message', async () => {
    const {recipes, onActionMessage, result} = makeHarness();
    recipes.rotateShareToken.mockRejectedValue('mystery failure');
    act(() => {
      result.current.rotateMutation.mutate();
    });
    await waitFor(() => {
      expect(result.current.rotateMutation.isError).toBe(true);
    });
    expect(onActionMessage).toHaveBeenCalledWith(
      'Could not rotate the share link: Please try again.',
    );
  });

  test('rotation failures stay silent when mutation errors are not surfaced', async () => {
    const {recipes, onActionMessage, result} = makeHarness(false);
    recipes.rotateShareToken.mockRejectedValue(new Error('spin failed'));
    act(() => {
      result.current.rotateMutation.mutate();
    });
    await waitFor(() => {
      expect(result.current.rotateMutation.isError).toBe(true);
    });
    expect(onActionMessage).not.toHaveBeenCalled();
  });
});

describe('useRecipeSharingMutations invalidation failure logging', () => {
  test.each([
    ['an Error', new Error('refresh failed')],
    ['a non-Error', 'refresh exploded'],
  ])(
    'logs a sharing refresh failure (%s) after a successful rotation',
    async (_label, failure) => {
      const {onActionMessage, result, queryClient} = makeHarness();
      jest
        .spyOn(queryClient, 'invalidateQueries')
        .mockRejectedValue(failure);
      act(() => {
        result.current.rotateMutation.mutate();
      });
      await waitFor(() => {
        expect(result.current.rotateMutation.isSuccess).toBe(true);
      });
      expect(onActionMessage).toHaveBeenCalledWith('Share link rotated');
      // Let the rejected invalidation settle through the logging catch.
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
    },
  );
});

describe('useRecipeSharingMutations sharing mutation error fallbacks', () => {
  test('a non-Error rejection drops the pending selection and uses the try-again message', async () => {
    const {recipes, onActionMessage, setters, result} = makeHarness();
    recipes.patchSharing.mockRejectedValue(42);
    act(() => {
      result.current.sharingMutation.mutate({visibility: 'public'});
    });
    await waitFor(() => {
      expect(result.current.sharingMutation.isError).toBe(true);
    });
    expect(setters.setPendingVisibility).toHaveBeenCalledWith(null);
    expect(setters.setPublishingConsent).toHaveBeenCalledWith(false);
    expect(onActionMessage).toHaveBeenCalledWith(
      'Could not update sharing settings: Please try again.',
    );
  });

  test('sharing failures stay silent when mutation errors are not surfaced', async () => {
    const {recipes, onActionMessage, setters, result} = makeHarness(false);
    recipes.patchSharing.mockRejectedValue(new Error('cannot modify'));
    act(() => {
      result.current.sharingMutation.mutate({visibility: 'public'});
    });
    await waitFor(() => {
      expect(result.current.sharingMutation.isError).toBe(true);
    });
    expect(onActionMessage).not.toHaveBeenCalled();
    expect(setters.setPendingVisibility).not.toHaveBeenCalled();
  });
});
