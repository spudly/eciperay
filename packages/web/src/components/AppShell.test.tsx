import {
  AnalyticsProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
  FEEDBACK_SHORTCUT_STORAGE_KEY,
  FeedbackPreferenceProvider,
  readAnalyticsConsent,
  writeFeedbackShortcutEnabled,
} from '@eciperay/client';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import userEvent from '@testing-library/user-event';
import {beforeEach, vi} from 'vitest';
import {Route, Routes, useLocation} from 'react-router-dom';

import {feedbackShortcutStorage} from '../lib/feedbackShortcutStorage.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {AppShell, recipeDetailRouteFor} from './AppShell.js';

const submitUserFeedback = vi.fn();

vi.mock('../lib/env.js', async importOriginal => {
  const actual = await importOriginal<typeof import('../lib/env.js')>();
  return {
    ...actual,
    POSTHOG_KEY: 'phc_test',
    POSTHOG_HOST: 'https://us.i.posthog.com',
  };
});

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {
    ...actual,
    readAnalyticsConsent: vi.fn(actual.readAnalyticsConsent),
    useAnalytics: () => ({
      ...actual.createAnalytics(actual.createNoopAnalyticsAdapter(), 'web'),
      submitUserFeedback,
    }),
  };
});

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
    const adminLink = await screen.findByRole('link', {name: 'Admin'});
    expect(adminLink).toHaveAttribute('href', '/admin');
    // The Admin item passes kind: 'admin' (#942), so the DS renders
    // its admin glyph inside the link — an svg, like every other
    // nav item's glyph — instead of the label alone. The glyph is
    // decorative; the link's accessible name stays 'Admin'.
    expect(adminLink.querySelector('svg') ?? null).not.toBeNull();
    // The profile avatar renders the user's initials from /auth/me
    // (#941): "Test User" → "TU", never the label-derived "PR". The
    // profile link's accessible name stays 'Profile' (asserted
    // above); the Avatar's own name is the user's name.
    expect(await screen.findByText('TU')).toBeInTheDocument();
    expect(screen.queryByText('PR')).not.toBeInTheDocument();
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

  test('profile avatar falls back to email-derived initials when no display name is set (#941)', async () => {
    const API = 'http://localhost:8080';
    server.use(
      http.get(`${API}/api/auth/me`, () =>
        HttpResponse.json({
          id: 'user-1',
          supabaseUid: 'user-1',
          email: 'stephen.sorensen@example.com',
          displayName: null,
          isAdmin: false,
          createdAt: '2024-01-01T00:00:00.000Z',
        }),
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
    // stephen.sorensen@… → "Stephen Sorensen" → "SS", not "PR".
    expect(await screen.findByText('SS')).toBeInTheDocument();
    expect(screen.queryByText('PR')).not.toBeInTheDocument();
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

describe('recipeDetailRouteFor (#818)', () => {
  test('matches both detail route families', () => {
    expect(recipeDetailRouteFor('/recipes/recipe-1')).toEqual({
      recipeId: 'recipe-1',
    });
    expect(recipeDetailRouteFor('/recipes/recipe-1/test-recipe')).toEqual({
      recipeId: 'recipe-1',
      slug: 'test-recipe',
    });
    expect(recipeDetailRouteFor('/recipe/recipe-1/test-recipe')).toEqual({
      recipeId: 'recipe-1',
      slug: 'test-recipe',
    });
  });

  test('rejects action subroutes and non-detail routes', () => {
    expect(recipeDetailRouteFor('/recipes/recipe-1/edit')).toBeNull();
    expect(recipeDetailRouteFor('/recipes/recipe-1/cook')).toBeNull();
    expect(recipeDetailRouteFor('/recipes/recipe-1/tweak-ai')).toBeNull();
    expect(
      recipeDetailRouteFor('/recipes/recipe-1/versions/v1/edit'),
    ).toBeNull();
    expect(recipeDetailRouteFor('/recipes')).toBeNull();
    expect(recipeDetailRouteFor('/meals')).toBeNull();
    expect(recipeDetailRouteFor('/')).toBeNull();
  });
});

describe('AppShell recipe detail slim bar (#818)', () => {
  test('supplies the contextual header on a detail route; the DS keeps the standard header at desktop width (#1069)', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          element={<AppShell />}
          path="/recipes/:recipeId/:slug"
        >
          <Route
            index
            element={<div>Page Content</div>}
          />
        </Route>
      </Routes>,
      {route: '/recipes/recipe-1/test-recipe'},
    );
    expect(screen.getByText('Page Content')).toBeInTheDocument();
    // The host supplies the contextual header unconditionally and
    // the DS decides by viewport (#1069): unmeasured/desktop web
    // renders the standard header (brand + nav), not the slim bar —
    // so the slim bar's favorite button (#881) is not rendered at
    // this width either; its wiring is covered by
    // AppShell.favorite.test.tsx, which stubs the DS page.
    const brandLinks = screen.getAllByRole('link', {name: 'Eciperay'});
    expect(brandLinks.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', {name: 'Recipes'})).toHaveAttribute(
      'href',
      '/recipes',
    );
    expect(
      screen.queryByRole('button', {name: 'Add to favorites'}),
    ).not.toBeInTheDocument();
  });

  test('supplies the contextual header on the public permalink route for a signed-out viewer', async () => {
    await renderWithProviders(
      <Routes>
        <Route path="/recipe/:id/:slug">
          <Route
            index
            element={
              <AppShell>
                <div>Page Content</div>
              </AppShell>
            }
          />
        </Route>
      </Routes>,
      {route: '/recipe/recipe-1/test-recipe', withAuth: false},
    );
    expect(screen.getByText('Page Content')).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Recipes'})).toHaveAttribute(
      'href',
      '/recipes',
    );
    expect(
      screen.queryByRole('button', {name: 'Add to favorites'}),
    ).not.toBeInTheDocument();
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

// The feedback bubble's host wiring (#669; moved from RootLayout in
// the @spudly/ui 17 adoption, #891): the DS AppShellPage renders the
// bubble + panel itself from its `feedbackBubble` prop; these tests
// cover the host's gating, open state, and form content — the DS
// owns the panel's sizing and styling.
describe('AppShell feedback bubble', () => {
  beforeEach(() => {
    localStorage.clear();
    submitUserFeedback.mockReset();
    submitUserFeedback.mockResolvedValue({error: null});
    vi.mocked(readAnalyticsConsent).mockReturnValue('accepted');
  });

  const renderShell = () =>
    renderWithProviders(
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

  test('is hidden by default', async () => {
    await renderShell();
    expect(
      screen.queryByRole('button', {name: 'Send feedback'}),
    ).not.toBeInTheDocument();
  });

  test('opens the feedback form when enabled and consent is accepted', async () => {
    await writeFeedbackShortcutEnabled(feedbackShortcutStorage, true);
    const user = userEvent.setup();
    await renderWithProviders(
      <FeedbackPreferenceProvider initialEnabled>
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
        </Routes>
      </FeedbackPreferenceProvider>,
    );

    await user.click(screen.getByRole('button', {name: 'Send feedback'}));
    expect(
      screen.getByRole('dialog', {name: 'Send feedback'}),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Tell us what happened/i),
    ).toBeInTheDocument();
    expect(localStorage.getItem(FEEDBACK_SHORTCUT_STORAGE_KEY)).toBe('true');
  });

  test('closes the dialog after submit or cancel', async () => {
    await writeFeedbackShortcutEnabled(feedbackShortcutStorage, true);
    const user = userEvent.setup();
    const analytics = {
      ...createAnalytics(createNoopAnalyticsAdapter(), 'web'),
      submitUserFeedback,
    };

    await renderWithProviders(
      <FeedbackPreferenceProvider initialEnabled>
        <AnalyticsProvider analytics={analytics}>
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
          </Routes>
        </AnalyticsProvider>
      </FeedbackPreferenceProvider>,
    );

    await user.click(screen.getByRole('button', {name: 'Send feedback'}));
    await user.type(
      screen.getByPlaceholderText(/Tell us what happened/i),
      'The floating button covers important controls.',
    );
    await user.click(screen.getByRole('button', {name: 'Submit feedback'}));
    await waitFor(
      () => {
        expect(
          screen.queryByRole('dialog', {name: 'Send feedback'}),
        ).not.toBeInTheDocument();
      },
      {timeout: 3000},
    );

    await user.click(screen.getByRole('button', {name: 'Send feedback'}));
    await user.click(screen.getByRole('button', {name: 'Cancel'}));
    expect(
      screen.queryByRole('dialog', {name: 'Send feedback'}),
    ).not.toBeInTheDocument();
  });
});
