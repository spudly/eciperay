import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';

import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {AdminUsersHost} from './AdminUsersHost.js';

const API = 'http://localhost:8080';

const users = [
  {
    id: 'user-1',
    email: 'admin@example.com',
    displayName: 'Admin One',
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

const mockMe = () => {
  server.use(
    http.get(`${API}/api/auth/me`, () =>
      HttpResponse.json({
        id: 'user-1',
        supabaseUid: 'user-1',
        email: 'admin@example.com',
        displayName: 'Admin One',
        isAdmin: true,
        isInternalTest: false,
        createdAt: '2024-01-01T00:00:00.000Z',
      }),
    ),
  );
};

const mockUsers = (onFetch?: () => void) => {
  server.use(
    http.get(`${API}/api/admin/users`, () => {
      onFetch?.();
      return HttpResponse.json({
        users,
        total: users.length,
        page: 1,
        pageSize: 1000,
      });
    }),
  );
};

describe('AdminUsersHost (#978)', () => {
  test('renders users from the endpoint with the admin nav, own Admin toggle disabled', async () => {
    mockMe();
    mockUsers();
    await renderWithProviders(<AdminUsersHost />);
    expect(await screen.findByText('Admin One')).toBeInTheDocument();
    expect(screen.getByText('Melody Sorensen')).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Users'})).toHaveAttribute(
      'href',
      '/admin/users',
    );
    expect(screen.getByRole('link', {name: 'Users'})).toHaveAttribute(
      'aria-current',
      'page',
    );
    // The signed-in admin's own Admin toggle is disabled
    // (self-lockout reflection), with its hint.
    const adminSwitches = screen.getAllByRole('switch', {name: 'Admin'});
    expect(adminSwitches[0]).toBeDisabled();
    expect(adminSwitches[1]).not.toBeDisabled();
    expect(
      screen.getByText("You can't remove your own Admin role."),
    ).toBeInTheDocument();
  });

  test('toggling QA posts to the role endpoint and patches the row without refetching', async () => {
    mockMe();
    let fetchCount = 0;
    mockUsers(() => {
      fetchCount += 1;
    });
    let postedBody: unknown;
    server.use(
      http.post(
        `${API}/api/admin/users/user-2/internal-test`,
        async ({request}) => {
          postedBody = await request.json();
          return HttpResponse.json({
            user: {...users[1], isInternalTest: true},
          });
        },
      ),
    );
    await renderWithProviders(<AdminUsersHost />);
    await screen.findByText('Melody Sorensen');
    const qaSwitches = screen.getAllByRole('switch', {name: 'QA'});
    await userEvent.click(qaSwitches[1]!);
    await waitFor(() => {
      expect(postedBody).toEqual({value: true});
    });
    // Success toast from the DS page, and the cached row patched in
    // place: the list endpoint is not refetched.
    expect(
      await screen.findByText('QA role added to Melody Sorensen.'),
    ).toBeInTheDocument();
    expect(fetchCount).toBe(1);
  });

  test('toggling Admin posts to the admin endpoint', async () => {
    mockMe();
    mockUsers();
    let postedBody: unknown;
    server.use(
      http.post(`${API}/api/admin/users/user-2/admin`, async ({request}) => {
        postedBody = await request.json();
        return HttpResponse.json({user: {...users[1], isAdmin: true}});
      }),
    );
    await renderWithProviders(<AdminUsersHost />);
    await screen.findByText('Melody Sorensen');
    const adminSwitches = screen.getAllByRole('switch', {name: 'Admin'});
    await userEvent.click(adminSwitches[1]!);
    await waitFor(() => {
      expect(postedBody).toEqual({value: true});
    });
    expect(
      await screen.findByText('Admin role added to Melody Sorensen.'),
    ).toBeInTheDocument();
  });

  test('a failed toggle shows the failure toast and leaves the row unchanged', async () => {
    mockMe();
    mockUsers();
    server.use(
      http.post(`${API}/api/admin/users/user-2/internal-test`, () =>
        HttpResponse.json({error: 'nope'}, {status: 500}),
      ),
    );
    await renderWithProviders(<AdminUsersHost />);
    await screen.findByText('Melody Sorensen');
    const qaSwitches = screen.getAllByRole('switch', {name: 'QA'});
    await userEvent.click(qaSwitches[1]!);
    expect(
      await screen.findByText(
        "Couldn't add the QA role to Melody Sorensen. Please try again.",
      ),
    ).toBeInTheDocument();
    const after = screen.getAllByRole('switch', {name: 'QA'});
    expect(after[1]).not.toBeChecked();
  });

  test('a failed list load renders the load-failed state with retry', async () => {
    mockMe();
    let calls = 0;
    server.use(
      http.get(`${API}/api/admin/users`, () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json({error: 'boom'}, {status: 500});
        }
        return HttpResponse.json({
          users,
          total: users.length,
          page: 1,
          pageSize: 1000,
        });
      }),
    );
    await renderWithProviders(<AdminUsersHost />);
    expect(
      await screen.findByText("Couldn't load the user list."),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', {name: 'Try again'}));
    expect(await screen.findByText('Melody Sorensen')).toBeInTheDocument();
    expect(calls).toBe(2);
  });
});
