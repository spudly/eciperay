import {act, screen} from '@testing-library/react';
import {Route, Routes} from 'react-router-dom';
import {afterEach, beforeEach, vi} from 'vitest';

import {renderWithProviders} from '../test/testUtils.js';

import {AuthGuard} from './AuthGuard.js';

const mockUseAuth = vi.fn();

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {...actual, useAuth: () => mockUseAuth()};
});

describe('AuthGuard', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('renders nothing while auth is loading (#667)', async () => {
    mockUseAuth.mockReturnValue({session: null, isLoading: true});
    await renderWithProviders(
      <Routes>
        <Route
          element={<AuthGuard />}
          path="/"
        >
          <Route
            index
            element={<div>Protected</div>}
          />
        </Route>
      </Routes>,
      {withAuth: false},
    );
    // No local spinner gate anymore: the guard renders nothing until
    // auth settles (there is no DS page on this route to carry a
    // `loading` prop).
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('Protected')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('Protected')).toBeNull();
  });

  test('redirects when no session', async () => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    await renderWithProviders(
      <Routes>
        <Route
          path="/login"
          element={<div>Login</div>}
        />
        <Route
          element={<AuthGuard />}
          path="/"
        >
          <Route
            index
            element={<div>Protected</div>}
          />
        </Route>
      </Routes>,
      {withAuth: false, routerProps: {initialEntries: ['/']}},
    );
    expect(screen.getByText('Login')).toBeInTheDocument();
  });

  test('renders outlet when session exists', async () => {
    mockUseAuth.mockReturnValue({
      session: {access_token: 't'},
      isLoading: false,
    });
    await renderWithProviders(
      <Routes>
        <Route
          element={<AuthGuard />}
          path="/"
        >
          <Route
            index
            element={<div>Protected</div>}
          />
        </Route>
      </Routes>,
      {withAuth: false},
    );
    expect(screen.getByText('Protected')).toBeInTheDocument();
  });
});
