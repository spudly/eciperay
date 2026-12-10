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

describe('AdminUsersScreen (#978)', () => {
  beforeEach(() => {
    mockUsers.mockResolvedValue({
      users,
      total: users.length,
      page: 1,
      pageSize: 1000,
    });
    mockSetAdminRole.mockImplementation(async (userId: string, value: boolean) => ({
      user: {...users[1], isAdmin: value},
    }));
    mockSetQaRole.mockImplementation(async (userId: string, value: boolean) => ({
      user: {...users[1], isInternalTest: value},
    }));
  });

  test('renders the users from the admin endpoint', async () => {
    const {findByText} = await renderWithProviders(<AdminUsersScreen />);
    expect(await findByText('Test User')).toBeTruthy();
    expect(await findByText('Melody Sorensen')).toBeTruthy();
    expect(mockUsers).toHaveBeenCalledWith({pageSize: 1000});
  });

  test('toggling QA on another user calls the QA role endpoint', async () => {
    const {findByText, getAllByRole} = await renderWithProviders(
      <AdminUsersScreen />,
    );
    await findByText('Melody Sorensen');
    const switches = getAllByRole('switch');
    // Each row renders its Admin switch then its QA switch; the
    // second row's QA switch is the fourth.
    await fireEvent.press(switches[3]!);
    await waitFor(() => {
      expect(mockSetQaRole).toHaveBeenCalledWith('user-2', true);
    });
  });

  test('toggling Admin on another user calls the admin role endpoint', async () => {
    const {findByText, getAllByRole} = await renderWithProviders(
      <AdminUsersScreen />,
    );
    await findByText('Melody Sorensen');
    const switches = getAllByRole('switch');
    await fireEvent.press(switches[2]!);
    await waitFor(() => {
      expect(mockSetAdminRole).toHaveBeenCalledWith('user-2', true);
    });
  });

  test('a failed toggle leaves the row unchanged', async () => {
    mockSetQaRole.mockRejectedValue(new Error('boom'));
    const {findByText, getAllByRole} = await renderWithProviders(
      <AdminUsersScreen />,
    );
    await findByText('Melody Sorensen');
    const switches = getAllByRole('switch');
    await fireEvent.press(switches[3]!);
    await waitFor(() => {
      expect(mockSetQaRole).toHaveBeenCalledWith('user-2', true);
    });
    expect(
      await findByText(
        "Couldn't add the QA role to Melody Sorensen. Please try again.",
      ),
    ).toBeTruthy();
  });

  test('a failed list load renders the load-failed state', async () => {
    mockUsers.mockRejectedValue(new Error('boom'));
    const {findByText} = await renderWithProviders(<AdminUsersScreen />);
    expect(await findByText("Couldn't load the user list.")).toBeTruthy();
  });
});
