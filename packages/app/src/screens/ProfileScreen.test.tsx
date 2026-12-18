import React from 'react';
import {fireEvent, waitFor} from '@testing-library/react-native';
import {Alert, Linking} from 'react-native';
import {
  FeedbackPreferenceContextProvider,
  PRIVACY_POLICY_URL,
  TERMS_OF_SERVICE_URL,
} from '@eciperay/client';

import {makeStackProps, renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';
import {tagsHref} from '../lib/deepLinks';
import type {ProfileStackParamList} from '../navigation/types';

import {ProfileScreen} from './ProfileScreen';

const defaultUseAuth = (): {session: {user: {email: string}} | null} => ({
  session: {user: {email: 'user@test.com'}},
});

const mockUseAuth = jest.fn(defaultUseAuth);

jest.mock('@eciperay/client', () => ({
  ...jest.requireActual('@eciperay/client'),
  useAuth: () => mockUseAuth(),
}));

jest.mock('../lib/supabase', () => ({supabase: {auth: {signOut: jest.fn()}}}));
jest.mock('../lib/api');

const mockGetNutritionGoals = eciperay.account.getNutritionGoals as jest.Mock;
const mockPutNutritionGoals = eciperay.account.putNutritionGoals as jest.Mock;
const mockGetAuthorDisplay = eciperay.account.getAuthorDisplay as jest.Mock;
const mockPutAuthorDisplay = eciperay.account.putAuthorDisplay as jest.Mock;
const mockListFamilySharing = eciperay.account
  .listFamilySharing as jest.Mock;
const mockCreateFamilySharing = eciperay.account
  .createFamilySharing as jest.Mock;
const mockDeleteFamilySharing = eciperay.account
  .deleteFamilySharing as jest.Mock;
const mockListShowLess = eciperay.discovery.listShowLess as jest.Mock;
const mockUndoShowLess = eciperay.discovery.undoShowLess as jest.Mock;
const mockListHidden = eciperay.discovery.listHidden as jest.Mock;
const mockUnhide = eciperay.discovery.unhide as jest.Mock;
const mockMe = eciperay.auth.me as jest.Mock;

const renderProfileScreen = async () =>
  await renderWithProviders(
    <FeedbackPreferenceContextProvider
      enabled={false}
      setEnabled={jest.fn()}
    >
      <ProfileScreen />
    </FeedbackPreferenceContextProvider>,
  );

describe('ProfileScreen', () => {
  beforeEach(() => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    mockGetNutritionGoals.mockResolvedValue({
      caloriesMin: null,
      caloriesMax: null,
      proteinGMin: null,
      proteinGMax: null,
      carbsGMin: null,
      carbsGMax: null,
      fatGMin: null,
      fatGMax: null,
      satietyScoreMin: null,
      satietyScoreMax: null,
    });
    mockPutNutritionGoals.mockResolvedValue({
      caloriesMin: 2000,
      caloriesMax: null,
      proteinGMin: null,
      proteinGMax: null,
      carbsGMin: null,
      carbsGMax: null,
      fatGMin: null,
      fatGMax: null,
      satietyScoreMin: null,
      satietyScoreMax: null,
    });
    mockGetAuthorDisplay.mockResolvedValue({
      displayName: 'Chef Alex',
      showOnPublicRecipes: true,
    });
    mockPutAuthorDisplay.mockImplementation(async settings => settings);
    mockListFamilySharing.mockResolvedValue([]);
    mockCreateFamilySharing.mockResolvedValue({
      ownerUserId: 'user-uuid-1',
      recipientUserId: 'recipient-uuid-2',
      recipientEmail: 'new@example.com',
      recipientDisplayName: null,
      createdAt: '2026-11-20T00:00:00.000Z',
    });
    mockDeleteFamilySharing.mockResolvedValue(undefined);
    mockListShowLess.mockResolvedValue([]);
    mockUndoShowLess.mockResolvedValue(undefined);
    mockListHidden.mockResolvedValue([]);
    mockUnhide.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
  test('shows the author-display load error from the en-XA catalog (#465)', async () => {
    mockGetAuthorDisplay.mockRejectedValue(new Error('offline'));
    const {findByText} = await renderWithProviders(
      <FeedbackPreferenceContextProvider
        enabled={false}
        setEnabled={jest.fn()}
      >
        <ProfileScreen />
      </FeedbackPreferenceContextProvider>,
      {locale: 'en-XA'},
    );
    expect(
      await findByText('Could not load your author display settings: offline~'),
    ).toBeTruthy();
  });

  test('renders without email when session is missing', async () => {
    // mockReturnValueOnce is not reliable here: the async renderer may
    // render more than once before committing, consuming the one-off value.
    mockUseAuth.mockReturnValue({session: null});
    try {
      const {queryByText} = await renderProfileScreen();
      await waitFor(() => {
        expect(queryByText('user@test.com')).toBeNull();
      });
    } finally {
      mockUseAuth.mockImplementation(defaultUseAuth);
    }
  });

  test('renders email and sign out button', async () => {
    const {findByText} = await renderProfileScreen();
    expect(await findByText('user@test.com')).toBeTruthy();
    expect(await findByText('Sign Out')).toBeTruthy();
  });

  test('signs out on button press', async () => {
    const {supabase} = require('../lib/supabase');
    const {findByText} = await renderProfileScreen();
    await fireEvent.press(await findByText('Sign Out'));
    expect(supabase.auth.signOut).toHaveBeenCalled();
  });

  test('renders the feedback shortcut preference toggle', async () => {
    const {findByText} = await renderProfileScreen();
    expect(await findByText('Show feedback shortcut')).toBeTruthy();
  });

  // Manage Tags is an href now (#248): a press opens the deep link
  // through Linking and the container's linking config routes it to
  // the Tags screen the old callback navigated to.
  test('opens the tags deep link for an admin', async () => {
    // Tag management is admin-only (#621): the link appears only
    // when /auth/me reports isAdmin.
    mockMe.mockResolvedValue({isAdmin: true});
    const {findByText} = await renderProfileScreen();
    await fireEvent.press(await findByText('Manage Tags'));
    expect(Linking.openURL).toHaveBeenCalledWith(tagsHref);
  });

  test('hides the tags link for a non-admin', async () => {
    mockMe.mockResolvedValue({isAdmin: false});
    const {queryByText, findByText} = await renderProfileScreen();
    // Wait for the profile to render, then the link must be absent.
    await findByText('Daily nutrition goals');
    expect(queryByText('Manage Tags')).toBeNull();
  });

  test('shows a profile load error with retry, then renders the tags link for an admin after retry', async () => {
    mockMe.mockRejectedValueOnce(new Error('boom'));
    mockMe.mockResolvedValue({isAdmin: true});
    const {findByText} = await renderProfileScreen();
    // A failed /auth/me is not a non-admin verdict (#650 review): an
    // explicit error with a retry action instead of silently hiding
    // Manage Tags as if non-admin were confirmed.
    expect(await findByText('Could not load your profile: boom')).toBeTruthy();
    await fireEvent.press(await findByText('Retry'));
    expect(await findByText('Manage Tags')).toBeTruthy();
  });

  test('opens legal document URLs', async () => {
    const {findByText} = await renderProfileScreen();
    await fireEvent.press(await findByText('Privacy Policy'));
    expect(Linking.openURL).toHaveBeenCalledWith(PRIVACY_POLICY_URL);
    await fireEvent.press(await findByText('Terms of Service'));
    expect(Linking.openURL).toHaveBeenCalledWith(TERMS_OF_SERVICE_URL);
  });

  test('saves nutrition goals', async () => {
    const {findByText, getByText} = await renderProfileScreen();
    await fireEvent.press(await findByText('Save goals'));
    await waitFor(() => {
      expect(mockPutNutritionGoals).toHaveBeenCalled();
    });
    expect(getByText('Save goals')).toBeTruthy();
  });

  test('shows nutrition goal save errors', async () => {
    mockPutNutritionGoals.mockRejectedValueOnce(new Error('Goals failed'));
    const {findByText} = await renderProfileScreen();
    await fireEvent.press(await findByText('Save goals'));
    expect(await findByText('Goals failed')).toBeTruthy();
  });

  // #666: author display, family sharing, and show-less are DS
  // ProfilePage data props now (the local forms are deleted); these
  // pin the host logic the props carry at screen level.
  test('loads and saves author display settings through the data prop', async () => {
    const {findByText, findByDisplayValue} = await renderProfileScreen();
    expect(await findByDisplayValue('Chef Alex')).toBeTruthy();
    expect(
      await findByText(
        'This name will be displayed on published recipes as their author.',
      ),
    ).toBeTruthy();
    await fireEvent.press(await findByText('Save author display'));
    await waitFor(() => {
      expect(mockPutAuthorDisplay).toHaveBeenCalledWith({
        displayName: 'Chef Alex',
        showOnPublicRecipes: true,
      });
    });
  });

  test('lists family sharing grants and confirms removal through the data prop', async () => {
    mockListFamilySharing.mockResolvedValue([
      {
        ownerUserId: 'user-uuid-1',
        recipientUserId: 'recipient-uuid-1',
        recipientEmail: 'sister@example.com',
        recipientDisplayName: 'Sister',
        createdAt: '2026-11-20T00:00:00.000Z',
      },
    ]);
    mockDeleteFamilySharing.mockResolvedValue(undefined);
    const alertSpy = jest.spyOn(Alert, 'alert');
    const {findByText} = await renderProfileScreen();
    expect(await findByText('Sister (sister@example.com)')).toBeTruthy();
    await fireEvent.press(await findByText('Remove'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Remove family sharing',
      expect.stringContaining('Sister (sister@example.com)'),
      expect.any(Array),
    );
    const buttons = alertSpy.mock.calls[0]?.[2] as
      | {text?: string; onPress?: () => void}[]
      | undefined;
    buttons?.find(button => button.text === 'Remove')?.onPress?.();
    await waitFor(() => {
      expect(mockDeleteFamilySharing).toHaveBeenCalledWith('recipient-uuid-1');
    });
  });

  test('lists show-less entries and undoes one through the data prop', async () => {
    mockListShowLess.mockResolvedValue([
      {
        userId: 'user-uuid-1',
        sourceRecipeId: 'recipe-1',
        createdAt: '2026-11-20T00:00:00.000Z',
        title: 'Tomato Soup',
      },
    ]);
    mockUndoShowLess.mockResolvedValue(undefined);
    const {findByText} = await renderProfileScreen();
    expect(await findByText('Tomato Soup')).toBeTruthy();
    await fireEvent.press(await findByText('Undo'));
    await waitFor(() => {
      expect(mockUndoShowLess).toHaveBeenCalledWith('recipe-1');
    });
  });

  test('lists hidden recipes and unhides one through the data prop, and the entry disappears', async () => {
    mockListHidden
      .mockResolvedValueOnce([
        {
          userId: 'user-uuid-1',
          recipeId: 'recipe-9',
          createdAt: '2026-11-20T00:00:00.000Z',
          title: 'Hidden Stew',
        },
      ])
      .mockResolvedValue([]);
    mockUnhide.mockResolvedValue(undefined);
    const {findByText, queryByText} = await renderProfileScreen();
    expect(await findByText('Hidden Stew')).toBeTruthy();
    await fireEvent.press(await findByText('Unhide'));
    await waitFor(() => {
      expect(mockUnhide).toHaveBeenCalledWith('recipe-9');
      expect(queryByText('Hidden Stew')).toBeNull();
    });
  });

  test('shows the hidden-recipes unhide error, then clears it on a successful unhide', async () => {
    mockListHidden.mockResolvedValue([
      {
        userId: 'user-uuid-1',
        recipeId: 'recipe-9',
        createdAt: '2026-11-20T00:00:00.000Z',
        title: 'Hidden Stew',
      },
    ]);
    mockUnhide.mockRejectedValueOnce(new Error('Unhide failed'));
    const {findByText, queryByText} = await renderProfileScreen();
    expect(await findByText('Hidden Stew')).toBeTruthy();
    await fireEvent.press(await findByText('Unhide'));
    expect(await findByText('Unhide failed')).toBeTruthy();

    await fireEvent.press(await findByText('Unhide'));
    await waitFor(() => {
      expect(mockUnhide).toHaveBeenCalledTimes(2);
      expect(queryByText('Unhide failed')).toBeNull();
    });
  });

  test('shows an error when the hidden list fails to load', async () => {
    mockListHidden.mockRejectedValue(new Error('hidden offline'));
    const {findByText} = await renderProfileScreen();
    expect(
      await findByText(/Could not load your hidden recipes: hidden offline/),
    ).toBeTruthy();
  });

  test('shows the empty state when no recipes are hidden', async () => {
    mockListHidden.mockResolvedValue([]);
    const {findByText} = await renderProfileScreen();
    expect(await findByText(/hidden any recipes yet/)).toBeTruthy();
  });

  test('shows the author display save error, then clears it on a successful save', async () => {
    mockPutAuthorDisplay.mockRejectedValueOnce(
      new Error('Author save failed'),
    );
    const {findByText, queryByText} = await renderProfileScreen();
    await fireEvent.press(await findByText('Save author display'));
    expect(await findByText('Author save failed')).toBeTruthy();

    // The default mock resolves: a successful save clears the error
    // (the mutation's onSuccess arm).
    await fireEvent.press(await findByText('Save author display'));
    await waitFor(() => {
      expect(mockPutAuthorDisplay).toHaveBeenCalledTimes(2);
      expect(queryByText('Author save failed')).toBeNull();
    });
  });

  test('shows the show-less undo error, then clears it on a successful undo', async () => {
    mockListShowLess.mockResolvedValue([
      {
        userId: 'user-uuid-1',
        sourceRecipeId: 'recipe-1',
        createdAt: '2026-11-20T00:00:00.000Z',
        title: 'Tomato Soup',
      },
    ]);
    mockUndoShowLess.mockRejectedValueOnce(new Error('Undo failed'));
    const {findByText, queryByText} = await renderProfileScreen();
    expect(await findByText('Tomato Soup')).toBeTruthy();
    await fireEvent.press(await findByText('Undo'));
    expect(await findByText('Undo failed')).toBeTruthy();

    await fireEvent.press(await findByText('Undo'));
    await waitFor(() => {
      expect(mockUndoShowLess).toHaveBeenCalledTimes(2);
      expect(queryByText('Undo failed')).toBeNull();
    });
  });

  test('adds a family sharing grant with the trimmed email and clears the field on success', async () => {
    const {findByPlaceholderText, getByPlaceholderText, findByText} =
      await renderProfileScreen();
    const field = await findByPlaceholderText('family@example.com');
    await fireEvent.changeText(field, '  new@example.com  ');
    await fireEvent.press(await findByText('Add family sharing'));
    await waitFor(() => {
      expect(mockCreateFamilySharing).toHaveBeenCalledWith('new@example.com');
    });
    // onSuccess cleared the email state.
    await waitFor(() => {
      expect(getByPlaceholderText('family@example.com').props.value ?? '').toBe(
        '',
      );
    });
  });

  test('does not add a family sharing grant for a whitespace-only email', async () => {
    const {findByPlaceholderText, findByText} = await renderProfileScreen();
    const field = await findByPlaceholderText('family@example.com');
    await fireEvent.changeText(field, '   ');
    await fireEvent.press(await findByText('Add family sharing'));
    expect(mockCreateFamilySharing).not.toHaveBeenCalled();
  });

  test('shows the family add error and clears it when the email is edited', async () => {
    mockCreateFamilySharing.mockRejectedValueOnce(
      new Error('No account found for that email address'),
    );
    const {findByPlaceholderText, findByText, queryByText} =
      await renderProfileScreen();
    const field = await findByPlaceholderText('family@example.com');
    await fireEvent.changeText(field, 'nobody@example.com');
    await fireEvent.press(await findByText('Add family sharing'));
    expect(
      await findByText('No account found for that email address'),
    ).toBeTruthy();

    // Editing the address clears the stale mutation error
    // (onEmailChange's setFamilyError(null)).
    await fireEvent.changeText(field, 'nobody2@example.com');
    await waitFor(() => {
      expect(
        queryByText('No account found for that email address'),
      ).toBeNull();
    });
  });

  test('labels a grant without a display name by its email alone in the remove confirmation', async () => {
    mockListFamilySharing.mockResolvedValue([
      {
        ownerUserId: 'user-uuid-1',
        recipientUserId: 'recipient-uuid-1',
        recipientEmail: 'brother@example.com',
        recipientDisplayName: null,
        createdAt: '2026-11-20T00:00:00.000Z',
      },
    ]);
    const alertSpy = jest.spyOn(Alert, 'alert');
    const {findByText} = await renderProfileScreen();
    expect(await findByText('brother@example.com')).toBeTruthy();
    await fireEvent.press(await findByText('Remove'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Remove family sharing',
      expect.stringContaining(
        'Remove family sharing for brother@example.com?',
      ),
      expect.any(Array),
    );
    const buttons = alertSpy.mock.calls[0]?.[2] as
      | {text?: string; onPress?: () => void}[]
      | undefined;
    buttons?.find(button => button.text === 'Remove')?.onPress?.();
    await waitFor(() => {
      expect(mockDeleteFamilySharing).toHaveBeenCalledWith('recipient-uuid-1');
    });
  });

  test('shows the family sharing load error when the grants fail to load', async () => {
    mockListFamilySharing.mockRejectedValue(new Error('offline'));
    const {findByText} = await renderProfileScreen();
    expect(
      await findByText(
        'Could not load your family sharing designations: offline',
      ),
    ).toBeTruthy();
  });

  test('shows the family remove error when deletion fails', async () => {
    mockListFamilySharing.mockResolvedValue([
      {
        ownerUserId: 'user-uuid-1',
        recipientUserId: 'recipient-uuid-1',
        recipientEmail: 'sister@example.com',
        recipientDisplayName: 'Sister',
        createdAt: '2026-11-20T00:00:00.000Z',
      },
    ]);
    mockDeleteFamilySharing.mockRejectedValueOnce(
      new Error('Remove failed'),
    );
    const alertSpy = jest.spyOn(Alert, 'alert');
    const {findByText} = await renderProfileScreen();
    expect(await findByText('Sister (sister@example.com)')).toBeTruthy();
    await fireEvent.press(await findByText('Remove'));
    const buttons = alertSpy.mock.calls[0]?.[2] as
      | {text?: string; onPress?: () => void}[]
      | undefined;
    buttons?.find(button => button.text === 'Remove')?.onPress?.();
    expect(await findByText('Remove failed')).toBeTruthy();
  });
});
