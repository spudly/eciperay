import {fireEvent, waitFor} from '@testing-library/react-native';
import React from 'react';

import {renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';

import {AdminUsersScreen} from './AdminUsersScreen';

jest.mock('../lib/api');

const mockUsers = eciperay.admin.users as jest.Mock;
const mockSetAdminRole = eciperay.admin.setAdminRole as jest.Mock;
const mockSetQaRole = eciperay.admin.setQaRole as jest.Mock;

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
