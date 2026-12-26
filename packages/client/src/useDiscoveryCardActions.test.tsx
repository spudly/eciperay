import {act, renderHook, waitFor} from '@testing-library/react';

import type {EciperayClient} from './createEciperayClient.js';
import {makeHookWrapper} from './test/hookTestUtils.js';
import {useDiscoveryCardActions} from './useDiscoveryCardActions.js';

const labels = {
  save: 'Save',
  unsave: 'Unsave',
  notInterested: 'Not interested',
  showLess: 'Show less like this',
  follow: 'Follow author',
  unfollow: 'Unfollow author',
};

const makeHarness = () => {
  const discovery = {
    listSaved: jest.fn().mockResolvedValue([
      {
        userId: 'user-1',
        recipeId: 'recipe-saved',
        createdAt: '2026-12-01T00:00:00.000Z',
        slug: 'saved-soup',
        title: 'Saved Soup',
      },
    ]),
    listFollowing: jest.fn().mockResolvedValue([
      {
        followerId: 'user-1',
        followeeId: 'author-followed',
        followeeEmail: 'followed@example.com',
        followeeDisplayName: 'Followed',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ]),
    listHidden: jest.fn().mockResolvedValue([]),
    listShowLess: jest.fn().mockResolvedValue([
      {
        userId: 'user-1',
        sourceRecipeId: 'recipe-saved',
        createdAt: '2026-12-01T00:00:00.000Z',
        title: 'Saved Soup',
      },
    ]),
    save: jest.fn().mockResolvedValue({}),
    unsave: jest.fn().mockResolvedValue(null),
    hide: jest.fn().mockResolvedValue({}),
    showLess: jest.fn().mockResolvedValue({}),
    follow: jest.fn().mockResolvedValue({}),
    unfollow: jest.fn().mockResolvedValue(null),
  };
  const client = {discovery} as unknown as EciperayClient;
  const {wrapper, queryClient} = makeHookWrapper();
  const {result} = renderHook(
    () => useDiscoveryCardActions({client, userId: 'user-1', labels}),
    {wrapper},
  );
  return {discovery, queryClient, result};
};

describe('useDiscoveryCardActions (#794 tranche 2)', () => {
  test('builds state-aware labels: saved recipes read Unsave, followed authors read Unfollow', async () => {
    const {result} = makeHarness();
    await waitFor(() => {
      expect(result.current.savedRecipeIds.has('recipe-saved')).toBe(true);
    });

    const savedActions = result.current.actionsFor({
      id: 'recipe-saved',
      authorId: 'author-followed',
    });
    // Tranche 4 (#1205 contract): every action carries its DS icon name
    // and its pressed toggle state — saved + show-less-active read
    // pressed for this recipe, and the followed author reads pressed.
    expect(
      savedActions.map(action => [action.id, action.icon, action.pressed]),
    ).toEqual([
      ['save', 'bookmark', true],
      ['not-interested', 'thumbsDown', false],
      ['show-less', 'trash', true],
      ['follow', 'profile', true],
    ]);
    expect(savedActions.map(action => [action.id, action.label])).toEqual([
      ['save', 'Unsave'],
      ['not-interested', 'Not interested'],
      ['show-less', 'Show less like this'],
      ['follow', 'Unfollow author'],
    ]);

    const freshActions = result.current.actionsFor({
      id: 'recipe-new',
      authorId: 'author-new',
    });
    expect(freshActions.map(action => [action.id, action.label])).toEqual([
      ['save', 'Save'],
      ['not-interested', 'Not interested'],
      ['show-less', 'Show less like this'],
      ['follow', 'Follow author'],
    ]);
  });

  test('omits Follow when the item carries no author id or is the viewer’s own', async () => {
    const {result} = makeHarness();
    await waitFor(() => {
      expect(result.current.savedRecipeIds.size).toBe(1);
    });
    expect(
      result.current.actionsFor({id: 'recipe-new'}).map(a => a.id),
    ).toEqual(['save', 'not-interested', 'show-less']);
    expect(
      result.current
        .actionsFor({id: 'recipe-new', authorId: 'user-1'})
        .map(a => a.id),
    ).toEqual(['save', 'not-interested', 'show-less']);
  });

  test('choosing an action fires the matching tranche-1 client call', async () => {
    const {discovery, result} = makeHarness();
    await waitFor(() => {
      expect(result.current.savedRecipeIds.has('recipe-saved')).toBe(true);
    });

    const byId = (actions: {id: string; onSelect: () => void}[], id: string) =>
      actions.find(action => action.id === id);

    act(() => {
      byId(result.current.actionsFor({id: 'recipe-new'}), 'save')?.onSelect();
    });
    await waitFor(() => {
      expect(discovery.save).toHaveBeenCalledWith('recipe-new');
    });

    act(() => {
      byId(
        result.current.actionsFor({id: 'recipe-saved'}),
        'save',
      )?.onSelect();
    });
    await waitFor(() => {
      expect(discovery.unsave).toHaveBeenCalledWith('recipe-saved');
    });

    act(() => {
      byId(
        result.current.actionsFor({id: 'recipe-new'}),
        'not-interested',
      )?.onSelect();
    });
    await waitFor(() => {
      expect(discovery.hide).toHaveBeenCalledWith('recipe-new');
    });

    act(() => {
      byId(
        result.current.actionsFor({id: 'recipe-new'}),
        'show-less',
      )?.onSelect();
    });
    await waitFor(() => {
      expect(discovery.showLess).toHaveBeenCalledWith('recipe-new');
    });

    act(() => {
      byId(
        result.current.actionsFor({id: 'recipe-new', authorId: 'author-new'}),
        'follow',
      )?.onSelect();
    });
    await waitFor(() => {
      expect(discovery.follow).toHaveBeenCalledWith('author-new');
    });

    act(() => {
      byId(
        result.current.actionsFor({
          id: 'recipe-new',
          authorId: 'author-followed',
        }),
        'follow',
      )?.onSelect();
    });
    await waitFor(() => {
      expect(discovery.unfollow).toHaveBeenCalledWith('author-followed');
    });
  });

  test('signed-out actions render unpressed and route every press to the signed-out callback instead of a mutation (#1429)', async () => {
    const discovery = {
      listSaved: jest.fn().mockResolvedValue([]),
      listFollowing: jest.fn().mockResolvedValue([]),
      listHidden: jest.fn().mockResolvedValue([]),
      listShowLess: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockResolvedValue({}),
      unsave: jest.fn().mockResolvedValue(null),
      hide: jest.fn().mockResolvedValue({}),
      showLess: jest.fn().mockResolvedValue({}),
      follow: jest.fn().mockResolvedValue({}),
      unfollow: jest.fn().mockResolvedValue(null),
    };
    const client = {discovery} as unknown as EciperayClient;
    const {wrapper} = makeHookWrapper();
    const onSignedOutAction = jest.fn();
    const {result} = renderHook(
      () =>
        useDiscoveryCardActions({
          client,
          userId: 'anonymous',
          labels,
          enabled: false,
          onSignedOutAction,
        }),
      {wrapper},
    );

    const actions = result.current.actionsFor({
      id: 'recipe-new',
      authorId: 'author-new',
    });
    expect(actions.map(action => [action.id, action.label, action.pressed])).toEqual([
      ['save', 'Save', false],
      ['not-interested', 'Not interested', false],
      ['show-less', 'Show less like this', false],
      ['follow', 'Follow author', false],
    ]);
    // No viewer lists are loaded for a guest.
    expect(discovery.listSaved).not.toHaveBeenCalled();
    expect(discovery.listFollowing).not.toHaveBeenCalled();
    expect(discovery.listHidden).not.toHaveBeenCalled();
    expect(discovery.listShowLess).not.toHaveBeenCalled();

    for (const action of actions) {
      act(() => {
        action.onSelect();
      });
    }
    expect(onSignedOutAction).toHaveBeenCalledTimes(actions.length);
    expect(discovery.save).not.toHaveBeenCalled();
    expect(discovery.hide).not.toHaveBeenCalled();
    expect(discovery.showLess).not.toHaveBeenCalled();
    expect(discovery.follow).not.toHaveBeenCalled();
  });

  test('exposes the saved recipes for the merged own-list rendering', async () => {
    const {result} = makeHarness();
    await waitFor(() => {
      expect(result.current.savedRecipes).toHaveLength(1);
    });
    expect(result.current.savedRecipes[0]?.title).toBe('Saved Soup');
    expect(result.current.followingIds.has('author-followed')).toBe(true);
  });
});
