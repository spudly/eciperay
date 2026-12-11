import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {adminUsersFixture} from './adminUsersFixtures.js';
import {AdminUsersPage} from './AdminUsersPage.js';

describe('AdminUsersPage (#978)', () => {
  test('renders its title and the supplied users', async () => {
    await renderWithProviders(
      <AdminUsersPage users={adminUsersFixture} onToggleRole={() => { /* noop */ }} />,
    );
    expect(screen.getByText('Users')).toBeTruthy();
    expect(screen.getByText('Stephen Sorensen')).toBeTruthy();
    expect(screen.getByText('melody@example.com')).toBeTruthy();
    expect(screen.getByText('baker@example.com')).toBeTruthy();
  });

  test('renders the empty state for an empty user list', async () => {
    await renderWithProviders(
      <AdminUsersPage users={[]} onToggleRole={() => { /* noop */ }} />,
    );
    expect(screen.getByText('No users yet.')).toBeTruthy();
  });
});
