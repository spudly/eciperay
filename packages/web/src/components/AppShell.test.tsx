import {fireEvent, screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import userEvent from '@testing-library/user-event';
import {Route, Routes, useLocation} from 'react-router-dom';

import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {AppShell} from './AppShell.js';

describe('AppShell', () => {
  test('renders the DS shell nav and outlet', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          element={<AppShell />}
          path="/"
        >
          <Route
            index
            element={<div>Page Content</div>}
          />
        </Route>
      </Routes>,
    );
    // The brand wordmark is a real link home (the DS BrandLink) —
    // and the BigFooter's brand anchor is the second such link.
    const brandLinks = screen.getAllByRole('link', {name: 'Eciperay'});
    expect(brandLinks).toHaveLength(2);
    for (const brandLink of brandLinks) {
      expect(brandLink).toHaveAttribute('href', '/');
    }
    // The brand mark renders beside the wordmark (#620): the shell
    // and footer brand data name the DS-owned 'eciperay' mark. The
    // header's BrandLink carries the mark's graphic (an svg) inside
    // the anchor; the BigFooter renders its mark beside its anchor,
    // inside the footer landmark. The mark is decorative — the
    // links' accessible name stays 'Eciperay', as asserted above.
    expect(brandLinks[0]?.querySelector('svg') ?? null).not.toBeNull();
    expect(
      screen.getByRole('contentinfo').querySelector('svg'),
    ).not.toBeNull();
    // Nav items cross as data with DS section kinds; every item
    // is a real link with its href.
    expect(screen.getByRole('link', {name: 'Recipes'})).toHaveAttribute(
      'href',
      '/recipes',
    );
    expect(screen.getByRole('link', {name: 'Meals'})).toHaveAttribute(
      'href',
      '/meals?tab=plans',
    );
    expect(screen.getByRole('link', {name: 'Profile'})).toHaveAttribute(
      'href',
      '/profile',
    );
    // The test user is an admin, so the admin-only Admin entry is
    // offered, pointing at the admin landing page (#842).
    expect(await screen.findByRole('link', {name: 'Admin'})).toHaveAttribute(
      'href',
      '/admin',
    );
    // Shared-with-me has no nav item of its own: it lives on the
    // unified Recipes browse (#409).
    expect(screen.queryByText('Shared with me')).not.toBeInTheDocument();
    expect(screen.getByText('Page Content')).toBeInTheDocument();
    // The shell footer is the one shared BigFooter, carrying the
    // Do Not Sell or Share link to the consent surface (#425).
    expect(
      screen.getByRole('link', {
        name: 'Do Not Sell or Share My Personal Information',
      }),
    ).toHaveAttribute('href', '/privacy/consent');
  });

  test('shows a profile load error with retry and keeps other destinations usable', async () => {
    const API = 'http://localhost:8080';
    server.use(
      http.get(`${API}/api/auth/me`, () =>
        HttpResponse.json({message: 'boom'}, {status: 500}),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          element={<AppShell />}
          path="/"
        >
          <Route
            index
            element={<div>Page Content</div>}
          />
        </Route>
      </Routes>,
    );
    // A failed /auth/me is not a non-admin verdict (#650 review): the
    // failure surfaces as a DS-rendered header retry action (data +
    // callback only — no app-styled panel, DS #119; a shell notice
    // slot is design-system #765), Admin stays hidden, and the rest of
    // the shell keeps working.
    expect(
      await screen.findByRole('button', {name: 'Try again'}),
    ).toBeInTheDocument();
    expect(screen.getByText('Page Content')).toBeInTheDocument();
    expect(screen.queryByRole('link', {name: 'Admin'})).not.toBeInTheDocument();
    server.use(
      http.get(`${API}/api/auth/me`, () =>
        HttpResponse.json({
          id: 'user-1',
          supabaseUid: 'user-1',
          email: 'test@example.com',
          displayName: 'Test User',
          isAdmin: true,
          createdAt: '2024-01-01T00:00:00.000Z',
        }),
      ),
    );
    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
    expect(await screen.findByRole('link', {name: 'Admin'})).toHaveAttribute(
      'href',
      '/admin',
    );
  });

  test('applies the authenticated page head: site title and noindex (#414)', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          element={<AppShell />}
          path="/"
        >
          <Route
            index
            element={<div>Page Content</div>}
          />
        </Route>
      </Routes>,
    );
    // The head the retired host AppShell applied on master (#488)
    // must survive the move to AppShell.
    await waitFor(() => {
      expect(document.title).toBe('Eciperay');
    });
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
  });

  test('header search navigates to the unified Recipes browse with the term', async () => {
    const LocationProbe = () => {
      const {pathname, search} = useLocation();
      return <div>{`${pathname}${search}`}</div>;
    };
    await renderWithProviders(
      <Routes>
        <Route
          element={<AppShell />}
          path="/"
        >
          <Route
            index
            element={<div>Page Content</div>}
          />
          <Route
            path="/recipes"
            element={<LocationProbe />}
          />
        </Route>
      </Routes>,
    );
    // The DS SearchField submits on Enter (its onSubmitEditing
    // contract) — there is no separate Search button in the shell.
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'pasta{enter}',
    );
    expect(await screen.findByText('/recipes?q=pasta')).toBeInTheDocument();
  });

  test('header search input reflects the q param in the URL', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          element={<AppShell />}
          path="/recipes"
        >
          <Route
            index
            element={<div>Page Content</div>}
          />
        </Route>
      </Routes>,
      {route: '/recipes?q=pasta'},
    );
    expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue('pasta');
  });
});

describe('AppShell (signed-out)', () => {
  test('renders the public nav and a Sign in action, with no authenticated head', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          element={<AppShell />}
          path="/"
        >
          <Route
            index
            element={<div>Page Content</div>}
          />
        </Route>
      </Routes>,
      {withAuth: false},
    );
    expect(screen.getByText('Page Content')).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Recipes'})).toHaveAttribute(
      'href',
      '/recipes',
    );
    // The Sign in action is a real link to the login route (#248) —
    // the shared footer's Account column carries the same link, so
    // there are two, and both point at /login.
    const signInLinks = screen.getAllByRole('link', {name: 'Sign in'});
    expect(signInLinks.length).toBeGreaterThanOrEqual(1);
    for (const link of signInLinks) {
      expect(link).toHaveAttribute('href', '/login');
    }
    // Signed-in-only destinations are not offered signed-out.
    expect(screen.queryByRole('link', {name: 'Meals'})).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', {name: 'Profile'}),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', {name: 'Admin'})).not.toBeInTheDocument();
    // No noindex authenticated head for the public render.
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});
