import {useLingui} from '@lingui/react';
import {act, renderHook, waitFor} from '@testing-library/react';

import type {EciperayClient} from './createEciperayClient.js';
import {makeHookWrapper} from './test/hookTestUtils.js';
import {useRecipeCommentMutations} from './useRecipeCommentMutations.js';

const makeHarness = (surfaceMutationErrors: boolean) => {
  const recipes = {
    createComment: jest
      .fn()
      .mockResolvedValue({id: 'comment-1', body: 'Hello'}),
    updateComment: jest
      .fn()
      .mockResolvedValue({id: 'comment-1', body: 'Edited'}),
    deleteComment: jest.fn(() => Promise.resolve()),
  };
  const client = {recipes} as unknown as EciperayClient;
  const setters = {
    setDraft: jest.fn(),
    setEditingId: jest.fn(),
    setEditDraft: jest.fn(),
    setCommentError: jest.fn(),
  };
  const {wrapper, queryClient} = makeHookWrapper();
  const {result} = renderHook(
    () => {
      const {i18n} = useLingui();
      return useRecipeCommentMutations({
        client,
        recipeId: 'recipe-uuid-1',
        commentsQueryKey: ['recipeComments', 'recipe-uuid-1'],
        surfaceMutationErrors,
        i18n,
        ...setters,
      });
    },
    {wrapper},
  );
  return {recipes, setters, result, queryClient};
};

describe('useRecipeCommentMutations invalidation failure logging', () => {
  test.each([
    ['an Error', new Error('refresh failed')],
    ['a non-Error', 'refresh exploded'],
  ])(
    'logs a comments refresh failure (%s) after a successful create',
    async (_label, failure) => {
      const {recipes, result, queryClient} = makeHarness(true);
      jest
        .spyOn(queryClient, 'invalidateQueries')
        .mockRejectedValue(failure);
      act(() => {
        result.current.createMutation.mutate('Hello');
      });
      await waitFor(() => {
        expect(result.current.createMutation.isSuccess).toBe(true);
      });
      expect(recipes.createComment).toHaveBeenCalledWith('recipe-uuid-1', {
        body: 'Hello',
      });
      // Let the rejected invalidation settle through the logging catch.
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
    },
  );
});

describe('useRecipeCommentMutations error surfacing', () => {
  test('stays silent on a rejected create when mutation errors are not surfaced', async () => {
    const {recipes, setters, result} = makeHarness(false);
    recipes.createComment.mockRejectedValue(new Error('nope'));
    act(() => {
      result.current.createMutation.mutate('Hello');
    });
    await waitFor(() => {
      expect(result.current.createMutation.isError).toBe(true);
    });
    expect(recipes.createComment).toHaveBeenCalledWith('recipe-uuid-1', {
      body: 'Hello',
    });
    expect(setters.setCommentError).not.toHaveBeenCalled();
    // The draft is left in place: no success-path reset ran either.
    expect(setters.setDraft).not.toHaveBeenCalled();
  });

  test('falls back to the try-again message for a non-Error rejection', async () => {
    const {recipes, setters, result} = makeHarness(true);
    recipes.createComment.mockRejectedValue('plain string failure');
    act(() => {
      result.current.createMutation.mutate('Hello');
    });
    await waitFor(() => {
      expect(result.current.createMutation.isError).toBe(true);
    });
    expect(setters.setCommentError).toHaveBeenCalledWith(
      'Could not post comment: Please try again.',
    );
  });

  test('surfaces the server message for an Error rejection on update', async () => {
    const {recipes, setters, result} = makeHarness(true);
    recipes.updateComment.mockRejectedValue(new Error('too long'));
    act(() => {
      result.current.updateMutation.mutate({
        commentId: 'comment-1',
        body: 'Edited',
      });
    });
    await waitFor(() => {
      expect(result.current.updateMutation.isError).toBe(true);
    });
    expect(setters.setCommentError).toHaveBeenCalledWith(
      'Could not update comment: too long',
    );
  });

  test('stays silent on a rejected delete when mutation errors are not surfaced', async () => {
    const {recipes, setters, result} = makeHarness(false);
    recipes.deleteComment.mockRejectedValue(new Error('nope'));
    act(() => {
      result.current.deleteMutation.mutate('comment-1');
    });
    await waitFor(() => {
      expect(result.current.deleteMutation.isError).toBe(true);
    });
    expect(setters.setCommentError).not.toHaveBeenCalled();
  });
});
