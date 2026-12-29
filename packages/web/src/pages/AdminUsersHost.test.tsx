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
    email: 'jamie@example.com',
    displayName: 'Jamie Lee',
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
    expect(screen.getByText('Jamie Lee')).toBeInTheDocument();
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
    await screen.findByText('Jamie Lee');
    const qaSwitches = screen.getAllByRole('switch', {name: 'QA'});
    await userEvent.click(qaSwitches[1]!);
    await waitFor(() => {
      expect(postedBody).toEqual({value: true});
    });
    // Success toast from the DS page, and the cached row patched in
    // place: the list endpoint is not refetched.
    expect(
      await screen.findByText('QA role added to Jamie Lee.'),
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
    await screen.findByText('Jamie Lee');
    const adminSwitches = screen.getAllByRole('switch', {name: 'Admin'});
    await userEvent.click(adminSwitches[1]!);
    await waitFor(() => {
      expect(postedBody).toEqual({value: true});
    });
    expect(
      await screen.findByText('Admin role added to Jamie Lee.'),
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
    await screen.findByText('Jamie Lee');
    const qaSwitches = screen.getAllByRole('switch', {name: 'QA'});
    await userEvent.click(qaSwitches[1]!);
    expect(
      await screen.findByText(
        "Couldn't add the QA role to Jamie Lee. Please try again.",
      ),
    ).toBeInTheDocument();
    const after = screen.getAllByRole('switch', {name: 'QA'});
    expect(after[1]).not.toBeChecked();
  });

  test('renders a delete action for other users but not for the signed-in admin (#1052)', async () => {
    mockMe();
    mockUsers();
    await renderWithProviders(<AdminUsersHost />);
    await screen.findByText('Jamie Lee');
    expect(
      screen.getByRole('button', {name: 'Delete account for Jamie Lee'}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Delete account for Admin One'}),
    ).not.toBeInTheDocument();
  });

  // Drives the DS page's delete confirmation (#1177): type the
  // target's email, then press-and-hold the confirm button until
  // the hold completes (1800 ms in the DS tracker).
  const confirmDeletion = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.type(
      screen.getByPlaceholderText('jamie@example.com'),
      'jamie@example.com',
    );
    await user.pointer({
      keys: '[MouseLeft>]',
      // The hold button's accessible name carries its live hold
      // progress ("0 Delete account", rising as the hold runs).
      target: screen.getByRole('button', {name: /Delete account$/}),
    });
  };

  test('deleting a user calls the delete endpoint and removes the row without refetching', async () => {
    mockMe();
    let fetchCount = 0;
    mockUsers(() => {
      fetchCount += 1;
    });
    let deleteCount = 0;
    server.use(
      http.delete(`${API}/api/admin/users/user-2`, () => {
        deleteCount += 1;
        return HttpResponse.json({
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
        });
      }),
    );
    const user = userEvent.setup();
    await renderWithProviders(<AdminUsersHost />);
    await screen.findByText('Jamie Lee');
    await user.click(
      screen.getByRole('button', {name: 'Delete account for Jamie Lee'}),
    );
    expect(
      await screen.findByText("Delete Jamie Lee's account?"),
    ).toBeInTheDocument();
    await confirmDeletion(user);
    expect(
      await screen.findByText(
        'Account deleted for Jamie Lee.',
        {},
        {timeout: 5000},
      ),
    ).toBeInTheDocument();
    expect(deleteCount).toBe(1);
    expect(screen.queryByText('Jamie Lee')).not.toBeInTheDocument();
    expect(fetchCount).toBe(1);
  });

  test('a 409 real-content refusal shows the failure toast, keeps the row, and does not retry with confirmation', async () => {
    mockMe();
    mockUsers();
    let deleteCount = 0;
    let deleteBody: unknown;
    server.use(
      http.delete(`${API}/api/admin/users/user-2`, async ({request}) => {
        deleteCount += 1;
        deleteBody = await request.text();
        return HttpResponse.json(
          {
            user: users[1],
            ownedData: {
              recipes: 3,
              meals: 0,
              mealPlans: 1,
              shareGrantsGiven: 0,
              shareGrantsReceived: 0,
              familyGrantsGiven: 0,
              familyGrantsReceived: 0,
            },
            flaggedRealContent: true,
          },
          {status: 409},
        );
      }),
    );
    const user = userEvent.setup();
    await renderWithProviders(<AdminUsersHost />);
    await screen.findByText('Jamie Lee');
    await user.click(
      screen.getByRole('button', {name: 'Delete account for Jamie Lee'}),
    );
    await confirmDeletion(user);
    expect(
      await screen.findByText(
        "Couldn't delete the account for Jamie Lee. Please try again.",
        {},
        {timeout: 5000},
      ),
    ).toBeInTheDocument();
    // Exactly one unconfirmed call: the host never retries with
    // confirmRealContent, so the flagged account is not deleted.
    expect(deleteCount).toBe(1);
    expect(deleteBody ?? '').not.toContain('confirmRealContent');
    expect(screen.getByText('Jamie Lee')).toBeInTheDocument();
  });

  test('a failed list load shows the error view, and Try again recovers (#1229 tranche 3)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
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
      await screen.findByText('Something went wrong', {}, {timeout: 5000}),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText('Try again'));
    // The error view clearing is the first recovery signal: wait for
    // it explicitly (the #1438 pattern) instead of going straight to
    // the recovered rows, so the post-recovery assertion below only
    // starts once the reset boundary has actually remounted.
    await waitFor(
      () => {
        expect(screen.queryByText('Something went wrong')).toBeNull();
      },
      {timeout: 5000},
    );
    // The retry remounts the section and refetches both reads (the
    // test QueryClient's gcTime: 0 dropped the settled current-user
    // entry while the boundary showed its fallback, and the session
    // key settles in the same window) — allow longer than the
    // default findBy timeout for the rows to land. The earlier 5s
    // window expired under full-suite CI load (run 50677142112),
    // and the widened 10s window expired the same way in run
    // 52393869083 (#1445: the recovered list had still not rendered
    // when the query timed out, on a tree-identical head where the
    // test passed; a re-run with zero changes passed), while
    // standalone the test passes in ~3.4s. The window is now 20s,
    // and this test's own timeout is raised to 30s so the
    // explicit wait is not truncated by the suite's 15s
    // testTimeout once the earlier phases have consumed time under
    // load (see the per-test timeout note at the end of this test).
    // Every assertion is unchanged.
    expect(
      await screen.findByText('Jamie Lee', {}, {timeout: 20000}),
    ).toBeInTheDocument();
    expect(calls).toBeGreaterThanOrEqual(2);
    consoleError.mockRestore();
    // Per-test timeout (30s, the third argument below): the options
    // object form does not typecheck against this suite's global
    // test typing, so the timeout is passed positionally.
  }, 30000);
});
