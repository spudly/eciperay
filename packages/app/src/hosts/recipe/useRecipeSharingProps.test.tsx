import React from 'react';
import {act, waitFor} from '@testing-library/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {Linking, Share} from 'react-native';
import type {RecipeDetailPageSharing} from '@eciperay/client';

import {renderWithProviders} from '../../__tests__/testUtils';
import {makeRecipeDetail} from '../../__tests__/fixtures/recipe';
import {eciperay} from '../../lib/api';

import {
  useRecipeSharingProps,
  WEB_APP_BASE_URL,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';

jest.spyOn(Linking, 'openURL').mockImplementation(() => Promise.resolve());
jest
  .spyOn(Share, 'share')
  .mockResolvedValue({action: 'sharedAction', activityType: undefined});

jest.mock('../../lib/api', () => ({
  eciperay: {recipes: {patchSharing: jest.fn(), rotateShareToken: jest.fn()}},
}));

const mockPatchSharing = jest.mocked(eciperay.recipes.patchSharing);
const mockRotateShareToken = jest.mocked(eciperay.recipes.rotateShareToken);

/**
 * The sharing panel crosses into RecipeDetailPage as data props (#438 Part 3),
 * so its host logic is a hook: these tests drive the hook through a probe that
 * captures the props it returns for RecipeSharingView, and pin the conditional
 * composition (Save / consent / share-link / permalink blocks cross only when
 * the composed panel rendered them) and the mutation wiring the panel used to
 * own.
 */
const renderSharingProps = async (
  recipe = makeRecipeDetail(),
  locale?: 'en-XA',
) => {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  const onActionMessage = jest.fn();
  let captured: RecipeDetailPageSharing | null = null;
  const Probe = () => {
    const {i18n} = useLingui();
    captured = useRecipeSharingProps(eciperay, recipe, onActionMessage, {
      baseUrl: WEB_APP_BASE_URL,
      shareUrl: (url: string) => {
        void Share.share({message: url});
      },
      copyShareLinkLabel: i18n._({
        id: 'recipeSharing.copyLinkLabel',
        message: 'Share link',
      }),
      copyPermalinkLabel: i18n._({
        id: 'recipeSharing.copyPermalinkLabel',
        message: 'Share permalink',
      }),
    });
    return null;
  };
  await renderWithProviders(
    <QueryClientProvider client={queryClient}>
      <Probe />
    </QueryClientProvider>,
    {locale},
  );
  return {
    onActionMessage,
    props: () => {
      if (!captured) {
        throw new Error('hook did not render');
      }
      return captured;
    },
  };
};

describe('useRecipeSharingProps', () => {
  beforeEach(() => {
    mockPatchSharing.mockReset();
    mockRotateShareToken.mockReset();
    mockPatchSharing.mockResolvedValue({
      ...makeRecipeDetail({visibility: 'unlisted'}),
      shareToken: 'token-abc',
    });
    mockRotateShareToken.mockResolvedValue({
      ...makeRecipeDetail({visibility: 'unlisted'}),
      shareToken: 'rotated-token',
    });
  });

  test('renders sharing options from the en-XA Lingui catalog (#465)', async () => {
    const {props} = await renderSharingProps(makeRecipeDetail(), 'en-XA');
    expect(props().options.map(option => option.label)).toEqual([
      'Private~',
      'Unlisted link~',
      'Public~',
    ]);
  });

  test('renders sharing options with no pending blocks', async () => {
    const {props} = await renderSharingProps();
    expect(props().options.map(option => option.label)).toEqual([
      'Private',
      'Unlisted link',
      'Public',
    ]);
    expect(props().value).toBe('private');
    // No changed selection yet: no Save, no consent block, and a
    // private recipe carries neither link block.
    expect(props().onSave).toBeUndefined();
    expect(props().onConsentCheckedChange).toBeUndefined();
    expect(props().onRotateShareLink).toBeUndefined();
    expect(props().permalinkUrl).toBeUndefined();
  });

  test('requires consent before saving a first publish', async () => {
    const {props} = await renderSharingProps();
    await act(async () => {
      props().onValueChange('unlisted');
    });
    expect(props().onSave).toBeDefined();
    expect(props().saveLabel).toBe('Save sharing settings');
    expect(props().consentRequired).toBe(true);
    expect(props().consentChecked).toBe(false);
    expect(props().consentLabel).toBe('Publishing consent');
    // The consent copy carries the Privacy Policy link.
    expect(props().consentDescription).toBeTruthy();
    expect(mockPatchSharing).not.toHaveBeenCalled();
  });

  test('does not save a first publish without publishing consent', async () => {
    const {props} = await renderSharingProps();
    await act(async () => {
      props().onValueChange('unlisted');
    });
    expect(props().consentRequired).toBe(true);
    expect(props().consentChecked).toBe(false);
    await act(async () => {
      props().onSave?.();
    });
    expect(mockPatchSharing).not.toHaveBeenCalled();
  });

  test('saves visibility after publishing consent', async () => {
    const {props, onActionMessage} = await renderSharingProps();
    await act(async () => {
      props().onValueChange('unlisted');
    });
    await act(async () => {
      props().onConsentCheckedChange?.(true);
    });
    await act(async () => {
      props().onSave?.();
    });
    await waitFor(() => {
      expect(mockPatchSharing).toHaveBeenCalledWith(expect.any(String), {
        visibility: 'unlisted',
        publishingConsent: true,
      });
    });
    expect(onActionMessage).toHaveBeenCalledWith('Sharing settings updated');
  });

  test('shows public warning before saving', async () => {
    const {props} = await renderSharingProps();
    await act(async () => {
      props().onValueChange('public');
    });
    expect(props().publicWarning).toMatch(
      /once public, anyone can view this recipe/i,
    );
  });

  test('can switch back to private visibility', async () => {
    mockPatchSharing.mockResolvedValue(
      makeRecipeDetail({visibility: 'private'}),
    );
    const {props, onActionMessage} = await renderSharingProps(
      makeRecipeDetail({visibility: 'unlisted'}),
    );
    await act(async () => {
      props().onValueChange('private');
    });
    // Leaving a published state needs no consent block.
    expect(props().onConsentCheckedChange).toBeUndefined();
    await act(async () => {
      props().onSave?.();
    });
    await waitFor(() => {
      expect(mockPatchSharing).toHaveBeenCalled();
    });
    expect(onActionMessage).toHaveBeenCalledWith('Sharing settings updated');
  });

  test('rotates share links for unlisted recipes', async () => {
    const {props, onActionMessage} = await renderSharingProps(
      makeRecipeDetail({visibility: 'unlisted'}),
    );
    expect(props().rotateShareLinkLabel).toBe('Generate share link');
    await act(async () => {
      props().onRotateShareLink?.();
    });
    await waitFor(() => {
      expect(mockRotateShareToken).toHaveBeenCalled();
    });
    expect(onActionMessage).toHaveBeenCalledWith('Share link rotated');
    // The rotated token composes the share URL and enables the
    // share action, wired to the native share sheet.
    await waitFor(() => {
      expect(props().shareLinkUrl).toContain('rotated-token');
    });
    expect(props().copyShareLinkLabel).toBe('Share link');
    await act(async () => {
      props().onCopyShareLink?.();
    });
    expect(Share.share).toHaveBeenCalled();
    expect(onActionMessage).not.toHaveBeenCalledWith('Share link copied');
  });

  test('ignores rotate responses without a share token', async () => {
    mockRotateShareToken.mockResolvedValue(
      makeRecipeDetail({visibility: 'unlisted'}),
    );
    const {props} = await renderSharingProps(
      makeRecipeDetail({visibility: 'unlisted'}),
    );
    await act(async () => {
      props().onRotateShareLink?.();
    });
    await waitFor(() => {
      expect(mockRotateShareToken).toHaveBeenCalled();
    });
    expect(props().shareLinkUrl).toBeNull();
    expect(props().onCopyShareLink).toBeUndefined();
  });

  test('shows public permalink actions', async () => {
    const {props} = await renderSharingProps(
      makeRecipeDetail({visibility: 'public'}),
    );
    expect(props().permalinkLabel).toBe('Public permalink');
    expect(props().permalinkUrl).toBeTruthy();
    expect(props().copyPermalinkLabel).toBe('Share permalink');
    await act(async () => {
      props().onCopyPermalink?.();
    });
    expect(Share.share).toHaveBeenCalled();
  });
});
