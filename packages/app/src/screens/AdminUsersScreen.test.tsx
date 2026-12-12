import {fireEvent, waitFor} from '@testing-library/react-native';
import React from 'react';

import {renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';

import {AdminUsersScreen} from './AdminUsersScreen';

jest.mock('../lib/api');

const mockUsers = eciperay.admin.users as jest.Mock;
const mockSetAdminRole = eciperay.admin.setAdminRole as jest.Mock;
const mockSetQaRole = eciperay.admin.setQaRole as jest.Mock;
const mockDeleteUser = eciperay.admin.deleteUser as jest.Mock;

const users = [
  {
    id: 'user-uuid-1',
    email: 'test@example.com',
    displayName: 'Test User',
    isAdmin: true,
    isInternalTest: false,
  },
  {
    id: 'user-2',
    email: 'melody@example.com',
    displayName: 'Melody Sorensen',
    isAdmin: false,
    isInternalTest: false,
  },
];

/**
 * The DS Switch's native host element carries no accessibility
 * role in the RN test renderer — it is the accessible element
 * named 'Switch' with an onClick handler (Tamagui's press
 * wiring); a disabled switch (the signed-in admin's own Admin
 * toggle) carries no onClick. In row order the enabled switches
 * are: row 1 QA, row 2 Admin, row 2 QA (row 1's Admin switch is
 * the disabled own-admin one).
 */
const getSwitches = (utils: Awaited<ReturnType<typeof renderWithProviders>>) =>
  utils
    .getAllByRole('none')
    .filter(
      el =>
        el.props['name'] === 'Switch' &&
        typeof el.props['onClick'] === 'function',
    );

describe('AdminUsersScreen (#978)', () => {
  beforeEach(() => {
    mockUsers.mockResolvedValue({
      users,
      total: users.length,
      page: 1,
      pageSize: 1000,
    });
    mockSetAdminRole.mockImplementation(
      async (userId: string, value: boolean) => ({
        user: {...users[1], isAdmin: value},
      }),
    );
    mockSetQaRole.mockImplementation(
      async (userId: string, value: boolean) => ({
        user: {...users[1], isInternalTest: value},
      }),
    );
    mockDeleteUser.mockImplementation(async () => ({
      user: users[1],
      ownedData: {
        recipes: 0,
        meals: 0,
        mealPlans: 0,
        shareGrantsGiven: 0,
        shareGrantsReceived: 0,
        familyGrantsGiven: 0,
        familyGrantsReceived: 0,
      },
      flaggedRealContent: false,
    }));
  });

  test('renders the users from the admin endpoint', async () => {
    const utils = await renderWithProviders(<AdminUsersScreen />);
    expect(await utils.findByText('Test User')).toBeTruthy();
    expect(await utils.findByText('Melody Sorensen')).toBeTruthy();
    expect(mockUsers).toHaveBeenCalledWith({pageSize: 1000});
  });

  test('toggling QA on another user calls the QA role endpoint', async () => {
    const utils = await renderWithProviders(<AdminUsersScreen />);
    await utils.findByText('Melody Sorensen');
    const switches = getSwitches(utils);
    await fireEvent.press(switches[2]!);
    await waitFor(() => {
      expect(mockSetQaRole).toHaveBeenCalledWith('user-2', true);
    });
  });

  test('toggling Admin on another user calls the admin role endpoint', async () => {
    const utils = await renderWithProviders(<AdminUsersScreen />);
    await utils.findByText('Melody Sorensen');
    const switches = getSwitches(utils);
    await fireEvent.press(switches[1]!);
    await waitFor(() => {
      expect(mockSetAdminRole).toHaveBeenCalledWith('user-2', true);
    });
  });

  test('a failed toggle leaves the row unchanged', async () => {
    mockSetQaRole.mockRejectedValue(new Error('boom'));
    const utils = await renderWithProviders(<AdminUsersScreen />);
    await utils.findByText('Melody Sorensen');
    const switches = getSwitches(utils);
    await fireEvent.press(switches[2]!);
    await waitFor(() => {
      expect(mockSetQaRole).toHaveBeenCalledWith('user-2', true);
    });
    expect(
      await utils.findByText(
        "Couldn't add the QA role to Melody Sorensen. Please try again.",
      ),
    ).toBeTruthy();
  });

  test('renders a delete action for other users but not for the signed-in admin (#1052)', async () => {
    const utils = await renderWithProviders(<AdminUsersScreen />);
    await utils.findByText('Melody Sorensen');
    expect(
      utils.getByRole('button', {name: 'Delete account for Melody Sorensen'}),
    ).toBeTruthy();
    expect(
      utils.queryByRole('button', {name: 'Delete account for Test User'}),
    ).toBeNull();
  });

  // Drives the DS page's delete confirmation (#1177): type the
  // target's email, then press-and-hold the dialog's confirm
  // button (the last 'Delete account' text in the tree) until the
  // hold completes (1800 ms in the DS tracker).
  const confirmDeletion = async (
    utils: Awaited<ReturnType<typeof renderWithProviders>>,
  ) => {
    await fireEvent.changeText(
      utils.getByPlaceholderText('melody@example.com'),
      'melody@example.com',
    );
    const confirmButtons = utils.getAllByText('Delete account');
    await fireEvent(confirmButtons[confirmButtons.length - 1]!, 'pressIn');
  };

  test('deleting a user calls the delete endpoint and removes the row', async () => {
    const utils = await renderWithProviders(<AdminUsersScreen />);
    await utils.findByText('Melody Sorensen');
    await fireEvent.press(
      utils.getByRole('button', {name: 'Delete account for Melody Sorensen'}),
    );
    expect(
      await utils.findByText("Delete Melody Sorensen's account?"),
    ).toBeTruthy();
    await confirmDeletion(utils);
    await waitFor(
      () => {
        expect(mockDeleteUser).toHaveBeenCalledWith('user-2');
      },
      {timeout: 5000},
    );
    expect(
      await utils.findByText('Account deleted for Melody Sorensen.'),
    ).toBeTruthy();
    expect(utils.queryByText('Melody Sorensen')).toBeNull();
  });

  test('a 409 real-content refusal shows the failure toast, keeps the row, and does not retry with confirmation', async () => {
    mockDeleteUser.mockRejectedValue(
      Object.assign(new Error('API error 409'), {status: 409}),
    );
    const utils = await renderWithProviders(<AdminUsersScreen />);
    await utils.findByText('Melody Sorensen');
    await fireEvent.press(
      utils.getByRole('button', {name: 'Delete account for Melody Sorensen'}),
    );
    await confirmDeletion(utils);
    await waitFor(
      () => {
        expect(
          utils.getByText(
            "Couldn't delete the account for Melody Sorensen. Please try again.",
          ),
        ).toBeTruthy();
      },
      {timeout: 5000},
    );
    // Exactly one call, with no confirmRealContent argument: the
    // flagged account is not deleted.
    expect(mockDeleteUser).toHaveBeenCalledTimes(1);
    expect(mockDeleteUser).toHaveBeenCalledWith('user-2');
    expect(utils.getByText('Melody Sorensen')).toBeTruthy();
  });

  test('a failed list load renders the load-failed state', async () => {
    mockUsers.mockRejectedValue(new Error('boom'));
    const utils = await renderWithProviders(<AdminUsersScreen />);
    expect(await utils.findByText("Couldn't load the user list.")).toBeTruthy();
  });

  test('retrying a failed list load refetches and renders the users', async () => {
    mockUsers.mockRejectedValueOnce(new Error('boom'));
    const utils = await renderWithProviders(<AdminUsersScreen />);
    expect(await utils.findByText("Couldn't load the user list.")).toBeTruthy();
    await fireEvent.press(utils.getByRole('button', {name: 'Try again'}));
    expect(await utils.findByText('Melody Sorensen')).toBeTruthy();
    expect(mockUsers).toHaveBeenCalledTimes(2);
  });
});
