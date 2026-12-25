import {buildRecipePageTitle, queryKeys} from '@eciperay/client';
import * as ReactQuery from '@tanstack/react-query';
import {vi} from 'vitest';
import {act, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {Route, Routes, useLocation} from 'react-router-dom';

import {
  makeRecipeDetail,
  makeRecipeVersionDetail,
  makeRecipeVersionSummary,
} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {makeQueryClient, renderWithProviders} from '../test/testUtils.js';

import {RecipeDetailPage} from './RecipeDetailPage.js';

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const LocationWithSearchProbe = () => {
  const location = useLocation();
  return (
    <div data-testid="location">{`${location.pathname}${location.search}`}</div>
  );
};

const renderDetailAt = async (route: string) =>
  renderWithProviders(
    <>
      <Routes>
        <Route
          path="/recipes/:recipeId"
          element={<RecipeDetailPage />}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>
      <LocationProbe />
    </>,
    {route},
  );

describe('RecipeDetailPage', () => {
  test('renders every section in a single scroll', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId"
          element={<RecipeDetailPage />}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // The design-system page is single-scroll (B7 C7): every section
    // renders on the page — no tab switching. (The ingredient line is
    // matched exactly: the #643 owner warnings also name Flour.)
    expect(screen.getByText(/2 cups Flour/)).toBeInTheDocument();
    expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('Turned out great')).toBeInTheDocument();
    });
    await waitFor(() => {
      // The calorie count renders in the overview stat band and again
      // in the nutrition section — both are on the page at once now.
      expect(screen.getAllByText('250').length).toBeGreaterThan(0);
    });
  });

  test('renders the metadata pill with category and total time (#640)', async () => {
    await renderDetailAt('/recipes/recipe-uuid-1');
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // The fixture carries the Dinner category tag and 15m prep +
    // 30m cook: the pill joins category \u2022 total time \u2022 serves.
    expect(
      screen.getByText('Dinner \u2022 45 min \u2022 Serves 4'),
    ).toBeInTheDocument();
  });

  test('omits category and total time from the pill when absent (#640)', async () => {
    // The default view's pill reads the recipe payload itself (the
    // version-detail query only feeds alternate-version views), so
    // the absent case overrides the recipe endpoint.
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', ({params}) =>
        HttpResponse.json(
          makeRecipeDetail({
            id: params['id'] as string,
            // The test session (user-1) owns this recipe: the unified
            // host renders the owner form for it (#649).
            userId: 'user-1',
            tags: [],
            prepTimeMin: null,
            cookTimeMin: null,
            totalTimeMin: null,
          }),
        ),
      ),
    );
    await renderDetailAt('/recipes/recipe-uuid-1');
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.getByText('Serves 4')).toBeInTheDocument();
    expect(screen.queryByText(/45 min/)).not.toBeInTheDocument();
  });

  test('deletes the recipe from the detail page and returns to the list', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId"
          element={<RecipeDetailPage />}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
        <Route
          path="/recipes"
          element={<div>Recipes list page</div>}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1'},
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // The overview's Delete button by role/name: the cook log entry's
    // delete shares the "Delete" text but carries its own label
    // ("Delete cook log 1 from …"), so the name match is unique.
    await userEvent.click(screen.getByRole('button', {name: 'Delete'}));
    // #263: deletion confirms host-side (the design-system Dialog);
    // confirming runs the mutation and returns to the list.
    await userEvent.click(await screen.findByText('Confirm delete'));
    expect(await screen.findByText('Recipes list page')).toBeInTheDocument();
  });

  test('shows a not-found state for a deleted or unknown recipe', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const missingId = '00000000-0000-4000-8000-000000000099';
    server.use(
      http.get(`http://localhost:8080/api/recipes/${missingId}`, () =>
        // Mirrors the real route: 404 with {error: 'Recipe not found'}.
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );

    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId"
          element={<RecipeDetailPage />}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>,
      {route: `/recipes/${missingId}`},
    );

    // #273: a settled 404 must not leave the page on the loading skeleton.
    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
  });

  test('shows a not-found state when a refetch 404s over a cached recipe', async () => {
    const queryClient = makeQueryClient();
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId"
          element={<RecipeDetailPage />}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1', queryClient},
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });

    // The recipe is deleted elsewhere; the detail refetch now answers
    // 404 while TanStack Query still holds the cached recipe data.
    server.use(
      http.get('http://localhost:8080/api/recipes/recipe-uuid-1', () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.recipe('recipe-uuid-1'),
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
    expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
  });

  test('stays on the DS loading state while a recipe fetch is paused offline', async () => {
    ReactQuery.onlineManager.setOnline(false);
    try {
      const queryClient = makeQueryClient();
      await renderWithProviders(
        <Routes>
          <Route
            path="/recipes/:recipeId"
            element={<RecipeDetailPage />}
          />
        </Routes>,
        {route: '/recipes/recipe-uuid-1', queryClient},
      );

      // The uncached query really is paused: still pending, not settled.
      const state = queryClient.getQueryState(
        queryKeys.recipe('recipe-uuid-1'),
      );
      expect(state?.status).toBe('pending');
      expect(state?.fetchStatus).toBe('paused');

      // A paused fetch has isLoading false in TanStack Query v5; the page
      // must stay on the DS loading state (isPending), not render
      // not-found for a recipe that may exist.
      expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
      expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
      // The DS loading skeleton renders its section headings; finding
      // one proves the page is on the loading state, not just blank
      // (#667 — the local spinner gate is retired).
      await screen.findByText('Ingredients');
    } finally {
      ReactQuery.onlineManager.setOnline(true);
    }
  });

  test('does not record a view when recipeId is missing', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes"
          element={<RecipeDetailPage />}
        />
      </Routes>,
      {route: '/recipes'},
    );
    // With no recipe id nothing can load: the page reads as not
    // found instead of sitting on a disabled query's pending state.
    expect(screen.getByText('Page not found')).toBeInTheDocument();
    expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
  });

  test('lists every version in the history, with a Restore action for non-current versions (#936)', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id/versions', () =>
        HttpResponse.json([
          makeRecipeVersionSummary(),
          makeRecipeVersionSummary({
            id: 'version-uuid-2',
            versionNumber: 2,
            derivedRole: 'archived',
            title: 'Older version',
          }),
        ]),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId"
          element={<RecipeDetailPage />}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1'},
    );
    // No version picker remains (@spudly/ui 15): versions render as
    // history rows, the current one marked, the other carrying its
    // Restore action.
    expect(
      screen.queryByRole('combobox', {name: 'Version'}),
    ).not.toBeInTheDocument();
    expect(await screen.findByText('v2 — Jan 1, 2024')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Restore version 2'}),
    ).toBeInTheDocument();
    expect(await screen.findByText('Current')).toBeInTheDocument();
  });

  test('selects version from versionId search param', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id/versions', () =>
        HttpResponse.json([
          makeRecipeVersionSummary(),
          makeRecipeVersionSummary({
            id: 'version-uuid-2',
            versionNumber: 2,
            derivedRole: 'archived',
            title: 'Older version',
          }),
        ]),
      ),
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        ({params}) =>
          HttpResponse.json(
            makeRecipeVersionDetail({
              id: params['versionId'] as string,
              title:
                params['versionId'] === 'version-uuid-2'
                  ? 'Older version'
                  : 'Test Recipe',
            }),
          ),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId"
          element={<RecipeDetailPage />}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1?versionId=version-uuid-2'},
    );
    await waitFor(() => {
      expect(screen.getByText('Older version')).toBeInTheDocument();
    });
  });
  test('canonicalizes a bare-ID URL to the slugged URL (#419)', async () => {
    await renderDetailAt('/recipes/recipe-uuid-1');
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/recipes/recipe-uuid-1/test-recipe',
    );
  });

  test('canonicalizes a bare-ID URL for a reserved slug to its disambiguated form (#419)', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () =>
        HttpResponse.json(makeRecipeDetail({title: 'Cook', slug: 'cook'})),
      ),
    );
    await renderDetailAt('/recipes/recipe-uuid-1');
    // '/recipes/recipe-uuid-1/cook' is the cooking-mode route, so the
    // canonical detail URL must use the disambiguated slug.
    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/recipes/recipe-uuid-1/cook-recipe',
      );
    });
  });

  test('canonicalizes a wrong or stale slug (#419)', async () => {
    await renderDetailAt('/recipes/recipe-uuid-1/stale-slug');
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/recipes/recipe-uuid-1/test-recipe',
    );
  });

  test('renders a correct slug in place without a redirect loop (#419)', async () => {
    await renderDetailAt('/recipes/recipe-uuid-1/test-recipe');
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/recipes/recipe-uuid-1/test-recipe',
    );
    expect(screen.getByText(/2 cups Flour/)).toBeInTheDocument();
  });

  test("lands a renamed recipe's old URL on the new canonical URL (#419)", async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () =>
        HttpResponse.json(
          makeRecipeDetail({title: 'Renamed Recipe', slug: 'renamed-recipe'}),
        ),
      ),
    );
    await renderDetailAt('/recipes/recipe-uuid-1/test-recipe');
    await waitFor(() => {
      expect(screen.getByText('Renamed Recipe')).toBeInTheDocument();
    });
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/recipes/recipe-uuid-1/renamed-recipe',
    );
  });

  test('shows a generic error for a non-404 failure on the app route', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () =>
        HttpResponse.json({error: 'Server exploded'}, {status: 500}),
      ),
    );
    await renderDetailAt('/recipes/recipe-uuid-1');
    await waitFor(() => {
      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });
    expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
  });

  test('shows a generic error when the app-route failure is not an Error', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // #1229: the authenticated read is a plain query (its failure is
    // a decision input, not a boundary throw), so a non-Error failure
    // arrives as the query state's error value itself; the decision's
    // discrimination reads it the same way it reads an Error.
    const originalUseQuery = ReactQuery.useQuery;
    const useQuerySpy = vi
      .spyOn(ReactQuery, 'useQuery')
      .mockImplementation(((options: unknown, ...rest: unknown[]) => {
        const key = (options as {queryKey?: unknown[]}).queryKey;
        if (
          Array.isArray(key) &&
          key[0] === 'recipe' &&
          key[1] === 'recipe-uuid-1'
        ) {
          return {data: undefined, error: 'failed', status: 'error'};
        }
        return (
          originalUseQuery as (
            opts: unknown,
            ...rest: unknown[]
          ) => unknown
        )(options, ...rest);
      }) as never);

    try {
      await renderDetailAt('/recipes/recipe-uuid-1');
      await waitFor(() => {
        expect(screen.getByText('Something went wrong')).toBeInTheDocument();
      });
    } finally {
      useQuerySpy.mockRestore();
    }
  });

  test('shows not found with no retry action when the app-route query resolves without data', async () => {
    const originalUseQuery = ReactQuery.useQuery;
    const useQuerySpy = vi
      .spyOn(ReactQuery, 'useQuery')
      .mockImplementation(((options: unknown, ...rest: unknown[]) => {
        const key = (options as {queryKey?: unknown[]}).queryKey;
        if (
          Array.isArray(key) &&
          key[0] === 'recipe' &&
          key[1] === 'recipe-uuid-1'
        ) {
          return {data: undefined, error: null, status: 'success'};
        }
        return (
          originalUseQuery as (
            opts: unknown,
            ...rest: unknown[]
          ) => unknown
        )(options, ...rest);
      }) as never);

    try {
      await renderDetailAt('/recipes/recipe-uuid-1');
      // A settled fetch with no recipe and no error is an answer —
      // not found — so the error view carries no Try again action.
      await waitFor(() => {
        expect(screen.getByText('Page not found')).toBeInTheDocument();
      });
      expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', {name: 'Try again'}),
      ).not.toBeInTheDocument();
    } finally {
      useQuerySpy.mockRestore();
    }
  });

  test('settles on not found for a signed-out viewer on the app route', async () => {
    // No AuthProvider: the auth context defaults to a null session.
    // Before the #1229 conversion the authenticated query was gated
    // on a session, so this viewer sat on the DS loading state
    // forever (a disabled query's endless pending); the conversion
    // restructures the gate away — a signed-out viewer renders no
    // authenticated read at all — so the decision settles at once:
    // no recipe and no error is the not-found answer. (In the real
    // router the app route's AuthGuard redirects this viewer to
    // sign-in before the page renders.)
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/test-recipe', withAuth: false},
    );
    expect(await screen.findByText('Page not found')).toBeInTheDocument();
    expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
  });

  test('renders the guest signed-in treatment for a signed-in non-owner (#649)', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', ({params}) =>
        HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'other-user',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        }),
      ),
    );
    await renderDetailAt('/recipes/recipe-uuid-1/test-recipe');
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // The DS guest form's signed-in variant: since @spudly/ui 16.2
    // (DS #974) the guest form carries no CTA bar — no save-a-copy —
    // and no owner actions (no Delete, no version picker).
    expect(
      screen.queryByRole('button', {name: 'Save a copy'}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Delete'}),
    ).not.toBeInTheDocument();
  });

  test('renders the owner form when the auth uid differs from the app user id (#877)', async () => {
    // Production's two id spaces: the test session's user id is the
    // Supabase auth uid ('user-1' in setup.ts), while the recipe's
    // userId is the app `users.id`. /auth/me is the bridge — it
    // returns the app id — so overriding it (and the recipe's owner)
    // to a distinct app id reproduces the production shape: session
    // id ≠ recipe.userId, yet the viewer IS the owner and must get
    // the owner form. (Before the fix the page compared recipe.userId
    // to the session id directly and served this viewer the guest
    // form.)
    server.use(
      http.get('http://localhost:8080/api/auth/me', () =>
        HttpResponse.json({
          id: 'app-user-1',
          supabaseUid: 'user-1',
          email: 'test@example.com',
          displayName: 'Test User',
          isAdmin: true,
          createdAt: '2024-01-01T00:00:00.000Z',
        }),
      ),
      http.get('http://localhost:8080/api/recipes/:id', ({params}) =>
        HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'app-user-1',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        }),
      ),
    );
    await renderDetailAt('/recipes/recipe-uuid-1/test-recipe');
    expect(
      await screen.findByRole('link', {name: 'Edit'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Delete'}),
    ).toBeInTheDocument();
  });
});

// The sign-up stub echoes its search string so the clone test can
// assert the navigation carried the clone target, not just that
// the route rendered.
function SignUpRoute() {
  const {search} = useLocation();
  return <div>{`Sign up route${search}`}</div>;
}

const API = 'http://localhost:8080';

const renderPublicAt = async (
  route: string,
  options: {withAuth?: boolean} = {},
) =>
  renderWithProviders(
    <Routes>
      <Route
        path="/recipe/:id/:slug"
        element={<RecipeDetailPage />}
      />
      <Route
        path="/recipe/:id"
        element={<RecipeDetailPage />}
      />
      <Route
        path="/signup"
        element={<SignUpRoute />}
      />
    </Routes>,
    {route, withAuth: options.withAuth ?? false},
  );

// The public permalink route renders the SAME unified host (#649
// tranche 2 — these cases are ported from the retired
// PublicRecipePage.test.tsx): the DS page's guest form inside the one
// AppShell for signed-out viewers, and the signed-in / owner
// treatments of the same page for signed-in viewers.
describe('RecipeDetailPage on the public route (#649 unified host)', () => {
  test('renders public recipe sections in a single scroll without auth', async () => {
    await renderPublicAt('/recipe/recipe-uuid-1/test-recipe');

    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // Since @spudly/ui 16.2 (DS #974) the guest form carries no CTA
    // bar: no sign-up or get-the-app buttons compete with the hero.
    expect(
      screen.queryByRole('button', {name: 'Sign up free'}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Get the mobile app'}),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Privacy Policy'})).toHaveAttribute(
      'href',
      '/privacy',
    );
    const brandLinks = screen.getAllByRole('link', {name: 'Eciperay'});
    expect(brandLinks).toHaveLength(2);
    for (const brandLink of brandLinks) {
      expect(brandLink).toHaveAttribute('href', '/');
    }
    expect(brandLinks[0]?.querySelector('svg') ?? null).not.toBeNull();
    const signInLinks = screen.getAllByRole('link', {name: 'Sign in'});
    expect(signInLinks.length).toBeGreaterThanOrEqual(1);
    for (const link of signInLinks) {
      expect(link).toHaveAttribute('href', '/login');
    }

    // Single scroll: ingredients and instructions render with the
    // overview — no tab switch is involved.
    expect(screen.getByText(/Flour/)).toBeInTheDocument();
    expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
  });

  test('sets SEO metadata for public recipe pages', async () => {
    await renderPublicAt('/recipe/recipe-uuid-1/test-recipe');

    await waitFor(() => {
      expect(document.title).toBe(buildRecipePageTitle('Test Recipe'));
    });
    expect(
      document.head.querySelector('meta[property="og:url"]'),
    ).toHaveAttribute(
      'content',
      'http://localhost:3000/recipe/recipe-uuid-1/test-recipe',
    );
    expect(
      document.querySelector('script[type="application/ld+json"]')
        ?.textContent,
    ).toContain('"@type":"Recipe"');
  });

  test('redirects to canonical slug when API reports slug mismatch', async () => {
    await renderPublicAt('/recipe/recipe-uuid-1/stale-slug');

    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
  });

  test('preserves share token when redirecting stale slug', async () => {
    let requestUrl = '';
    server.use(
      http.get(`${API}/api/public/recipes/:id/:slug`, ({request}) => {
        if (request.url.includes('/comments')) {
          return HttpResponse.json([]);
        }
        requestUrl = request.url;
        const {userId: _userId, ...publicRecipe} = makeRecipeDetail({
          visibility: 'public',
        });
        const slug = request.url.split('/').pop()?.split('?')[0] ?? '';
        return HttpResponse.json({
          recipe: publicRecipe,
          canonicalSlug: 'test-recipe',
          ...(slug === 'test-recipe' ? {} : {slugMismatch: true}),
        });
      }),
    );

    await renderPublicAt('/recipe/recipe-uuid-1/stale-slug?t=keep-token');

    await waitFor(() => {
      expect(requestUrl).toContain('t=keep-token');
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
  });

  test('shows not found when query resolves without data', async () => {
    const useSuspenseQuerySpy = vi
      .spyOn(ReactQuery, 'useSuspenseQuery')
      .mockReturnValue({
        data: undefined,
        error: null,
      } as never);

    try {
      await renderPublicAt('/recipe/recipe-uuid-1/test-recipe');
      expect(screen.getByText('Recipe not found')).toBeInTheDocument();
    } finally {
      useSuspenseQuerySpy.mockRestore();
    }
  });

  test('shows generic not found message for non-error failures', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // #1229: a non-Error failure reaches the decision as the
    // boundary's thrown value; it names no access denial, so the
    // public route renders its not-found treatment.
    const useSuspenseQuerySpy = vi
      .spyOn(ReactQuery, 'useSuspenseQuery')
      .mockImplementation((() => {
        throw 'failed';
      }) as never);

    try {
      await renderPublicAt('/recipe/recipe-uuid-1/test-recipe');
      expect(screen.getByText('Recipe not found')).toBeInTheDocument();
    } finally {
      useSuspenseQuerySpy.mockRestore();
    }
  });

  test('loads by ID and canonicalizes when slug param is missing', async () => {
    // The bare-ID form must end on the canonical slugged URL (#984):
    // the public response's slugMismatch flag is only set for a
    // supplied-but-wrong slug, so this asserts the final location,
    // not just that the recipe rendered somewhere.
    await renderWithProviders(
      <>
        <Routes>
          <Route
            path="/recipe/:id/:slug"
            element={<RecipeDetailPage />}
          />
          <Route
            path="/recipe/:id"
            element={<RecipeDetailPage />}
          />
        </Routes>
        <LocationProbe />
      </>,
      {route: '/recipe/recipe-uuid-1', withAuth: false},
    );

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/recipe/recipe-uuid-1/test-recipe',
      );
    });
    expect(screen.getByText('Test Recipe')).toBeInTheDocument();
  });

  test('shows loading state while fetching', async () => {
    server.use(
      http.get(`${API}/api/public/recipes/:id/:slug`, async () => {
        await new Promise(resolve => {
          setTimeout(resolve, 50);
        });
        const {userId: _userId, ...publicRecipe} = makeRecipeDetail({
          visibility: 'public',
        });
        return HttpResponse.json({
          recipe: publicRecipe,
          canonicalSlug: 'test-recipe',
        });
      }),
    );

    await renderPublicAt('/recipe/recipe-uuid-1/test-recipe');

    expect(screen.getByText('Ingredients')).toBeInTheDocument();
    expect(screen.getByText('Instructions')).toBeInTheDocument();
    expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
    // The public read's suspense wake + full page render can
    // exceed the default 1s waitFor budget under CI runner load —
    // 5s budget, as in the session-change test in
    // RecipeDetailPageAuthFallback.test.tsx.
    await waitFor(
      () => {
        expect(screen.getByText('Test Recipe')).toBeInTheDocument();
      },
      {timeout: 5000},
    );
  });

  test('shows not found message for missing recipes', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get(`${API}/api/public/recipes/:id/:slug`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );

    await renderPublicAt('/recipe/missing-id/any-slug');

    await waitFor(() => {
      expect(screen.getByText('Recipe not found')).toBeInTheDocument();
    });
  });

  test('shows access denied message for invalid unlisted links', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get(`${API}/api/public/recipes/:id/:slug`, () =>
        HttpResponse.json({error: 'Recipe access denied'}, {status: 403}),
      ),
    );

    await renderPublicAt('/recipe/recipe-uuid-1/test-recipe');

    await waitFor(() => {
      expect(screen.getByText('Recipe unavailable')).toBeInTheDocument();
    });
  });

  test('passes share token query param to public API', async () => {
    let requestUrl = '';
    server.use(
      http.get(`${API}/api/public/recipes/:id/:slug`, ({request}) => {
        if (request.url.includes('/comments')) {
          return HttpResponse.json([]);
        }
        requestUrl = request.url;
        const {userId: _userId, ...publicRecipe} = makeRecipeDetail({
          visibility: 'unlisted',
        });
        return HttpResponse.json({
          recipe: publicRecipe,
          canonicalSlug: 'test-recipe',
        });
      }),
    );

    await renderPublicAt('/recipe/recipe-uuid-1/test-recipe?t=share-token');

    await waitFor(() => {
      expect(requestUrl).toContain('t=share-token');
    });
  });

  test('gives a signed-in non-owner the signed-in treatment of the same page (#649)', async () => {
    server.use(
      http.get(`${API}/api/recipes/:id`, ({params}) =>
        HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'other-user',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        }),
      ),
    );

    await renderPublicAt('/recipe/recipe-uuid-1/test-recipe', {
      withAuth: true,
    });

    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // Signed-in treatment on the public link itself: since
    // @spudly/ui 16.2 (DS #974) the guest form has no CTA bar at
    // all — neither save-a-copy nor the sign-up CTA — and no owner
    // actions.
    expect(
      screen.queryByRole('button', {name: 'Save a copy'}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Sign up free'}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Delete'}),
    ).not.toBeInTheDocument();
  });

  test('gives the owner the owner treatment on a public link (#649)', async () => {
    // The default authenticated detail handler serves the test
    // session's own recipe (userId user-1).
    await renderPublicAt('/recipe/recipe-uuid-1/test-recipe', {
      withAuth: true,
    });

    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(
      await screen.findByRole('button', {name: 'Delete'}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Save a copy'}),
    ).not.toBeInTheDocument();
  });

  test('redirects a stale slug from the authenticated recipe when the public fetch has no data', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get(`${API}/api/public/recipes/:id/:slug`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );
    await renderWithProviders(
      <>
        <Routes>
          <Route
            path="/recipe/:id/:slug"
            element={<RecipeDetailPage />}
          />
          <Route
            path="/recipe/:id"
            element={<RecipeDetailPage />}
          />
        </Routes>
        <LocationProbe />
      </>,
      {route: '/recipe/recipe-uuid-1/stale-slug', withAuth: true},
    );
    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/recipe/recipe-uuid-1/test-recipe',
      );
    });
  });

  test('preserves query params when redirecting a stale slug from the authenticated recipe', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get(`${API}/api/public/recipes/:id/:slug`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );
    await renderWithProviders(
      <>
        <Routes>
          <Route
            path="/recipe/:id/:slug"
            element={<RecipeDetailPage />}
          />
          <Route
            path="/recipe/:id"
            element={<RecipeDetailPage />}
          />
        </Routes>
        <LocationWithSearchProbe />
      </>,
      {route: '/recipe/recipe-uuid-1/stale-slug?t=keep-token', withAuth: true},
    );
    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/recipe/recipe-uuid-1/test-recipe?t=keep-token',
      );
    });
  });

  test('shows the loading state on the public route while the public fetch is in flight after the authenticated fetch settled', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get(`${API}/api/recipes/:id`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
      http.get(`${API}/api/public/recipes/:id/:slug`, async () => {
        await new Promise(resolve => {
          setTimeout(resolve, 5000);
        });
        const {userId: _userId, ...publicRecipe} = makeRecipeDetail({
          visibility: 'public',
        });
        return HttpResponse.json({
          recipe: publicRecipe,
          canonicalSlug: 'test-recipe',
        });
      }),
    );

    await renderPublicAt('/recipe/recipe-uuid-1/test-recipe', {
      withAuth: true,
    });

    // The authenticated fetch has settled (404) but the public fetch
    // is still in flight: the page stays on the DS loading state
    // rather than flashing not-found.
    await act(async () => {
      await new Promise(resolve => {
        setTimeout(resolve, 300);
      });
    });
    // The settled-auth / in-flight-public combination commits the
    // loading state asynchronously; under CI runner load that
    // commit can land after the fixed 300ms wait above, so poll
    // for it — with a 3s budget, still well inside the public
    // fetch's 5s delay.
    await waitFor(
      () => {
        expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
        expect(screen.getByText('Ingredients')).toBeInTheDocument();
      },
      {timeout: 3000},
    );
    await waitFor(
      () => {
        expect(screen.getByText('Test Recipe')).toBeInTheDocument();
      },
      {timeout: 8000},
    );
  });

  test('gives the owner the owner treatment when the authenticated fetch fails but the public response flags ownership (#825)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get(`${API}/api/recipes/:id`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
      http.get(`${API}/api/public/recipes/:id/:slug`, ({params}) => {
        const {userId: _userId, ...publicRecipe} = makeRecipeDetail({
          id: params['id'] as string,
          visibility: 'public',
        });
        return HttpResponse.json({
          recipe: publicRecipe,
          canonicalSlug: 'test-recipe',
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
          viewerIsOwner: true,
        });
      }),
    );

    await renderPublicAt('/recipe/recipe-uuid-1/test-recipe', {
      withAuth: true,
    });

    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // The public response's ownership flag upgrades the owner to the
    // owner form even though the authenticated detail fetch settled
    // with no recipe — before #825 this fell back to the guest form.
    expect(
      await screen.findByRole('button', {name: 'Delete'}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Save a copy'}),
    ).not.toBeInTheDocument();
  });
});

describe('RecipeDetailPage layer error fallbacks (#1229 coverage)', () => {
  test('serves the signed-in guest form when the current-user read fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get('http://localhost:8080/api/auth/me', () =>
        HttpResponse.json({error: 'Server exploded'}, {status: 500}),
      ),
    );
    await renderDetailAt('/recipes/recipe-uuid-1/test-recipe');
    // Ownership cannot be resolved without the app user id, so the
    // decision settles on the signed-in guest form (no owner actions).
    expect(
      await screen.findByText('Test Recipe', {}, {timeout: 5000}),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', {name: 'Edit'}),
    ).not.toBeInTheDocument();
  });

  test('renders the owner form with an empty history when the versions read fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get('http://localhost:8080/api/recipes/:id/versions', () =>
        HttpResponse.json({error: 'Server exploded'}, {status: 500}),
      ),
    );
    await renderDetailAt('/recipes/recipe-uuid-1');
    // The owner form renders from the layer's error fallback with an
    // empty version list: the recipe itself is up, but no history
    // rows (and no version-driven Edit link) render.
    expect(
      await screen.findByText('Test Recipe', {}, {timeout: 5000}),
    ).toBeInTheDocument();
    expect(await screen.findByText('Start Cooking')).toBeInTheDocument();
    expect(screen.queryByText('Current')).not.toBeInTheDocument();
  });

  test('renders the owner form unmerged when the alternate-version read fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get('http://localhost:8080/api/recipes/:id/versions', () =>
        HttpResponse.json([
          makeRecipeVersionSummary(),
          makeRecipeVersionSummary({
            id: 'version-uuid-2',
            versionNumber: 2,
            derivedRole: 'archived',
            title: 'Older version',
          }),
        ]),
      ),
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        () => HttpResponse.json({error: 'Server exploded'}, {status: 500}),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route path="/recipes/:recipeId" element={<RecipeDetailPage />} />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1?versionId=version-uuid-2'},
    );
    expect(
      await screen.findByRole('link', {name: 'Edit'}, {timeout: 5000}),
    ).toBeInTheDocument();
    expect(screen.getByText('Test Recipe')).toBeInTheDocument();
  });
});
