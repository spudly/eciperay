import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';
import {vi} from 'vitest';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {makeQueryClient, renderWithProviders} from '../test/testUtils.js';
import {queryKeys} from '@eciperay/client';
import {QueryClient} from '@tanstack/react-query';

import {eciperay} from '../lib/api.js';

import {RecipeDetailPage} from './RecipeDetailPage.js';

const mockUseAuth = vi.fn();
const mockLogger = {
  trace: vi.fn(),
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {
    ...actual,
    useAuth: () => mockUseAuth(),
    useAnalyticsLogger: () => mockLogger,
  };
});

const API = 'http://localhost:8080';

const sessionFor = (userId: string) => ({
  session: {
    access_token: `token-${userId}`,
    user: {id: userId, email: 'test@example.com'},
  },
  isLoading: false,
});

const publicRecipeHandler = http.get(
  `${API}/api/public/recipes/:id/:slug`,
  ({params}) => {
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
    });
  },
);

const authedRecipeHandler = (userId: string) =>
  http.get(`${API}/api/recipes/:id`, ({params}) =>
    HttpResponse.json({
      ...makeRecipeDetail({id: params['id'] as string, userId}),
      communityRating: null,
      viewerRating: null,
      viewerRatingIsStale: false,
    }),
  );

const renderPage = () =>
  renderWithProviders(
    <Routes>
      <Route path="/recipe/:id/:slug" element={<RecipeDetailPage />} />
    </Routes>,
    {route: '/recipe/recipe-uuid-1/test-recipe', withAuth: false},
  );

/**
 * #885: the #877 incident's undiagnosed layer. When a signed-in
 * viewer's authenticated fetch fails WITHOUT an answer (a client-side
 * token-read failure, a transient 5xx — anything but a 404), the page
 * cannot decide owner vs guest and must not silently settle on the
 * guest form fed by the public fetch: it shows a recoverable error
 * with a retry, logs the decision, and re-runs the fetch when the
 * session changes. A 404 keeps the old behavior — the public fetch
 * governs.
 */
describe('RecipeDetailPage authenticated-fetch fallback (#885)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('shows a recoverable error instead of the guest form when the authenticated fetch fails, and retry recovers the owner form', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let authedFails = true;
    server.use(
      publicRecipeHandler,
      http.get(`${API}/api/recipes/:id`, ({params}) => {
        if (authedFails) {
          return HttpResponse.json(
            {error: 'Server exploded'},
            {status: 500},
          );
        }
        return HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'user-1',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        });
      }),
    );
    mockUseAuth.mockReturnValue(sessionFor('user-1'));

    await renderPage();

    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    // The guest form never rendered: no recipe content was served to
    // a viewer whose ownership the page could not decide.
    expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Mix dry ingredients'),
    ).not.toBeInTheDocument();
    // The decision is logged so the failure path is diagnosable
    // against AuthProvider's session-restore log.
    expect(mockLogger.warn).toHaveBeenCalledWith(
      'recipe_detail.authed_fetch_failed',
      expect.objectContaining({route: 'public'}),
    );

    authedFails = false;
    await userEvent.click(
      screen.getByRole('button', {name: 'Try again'}),
    );
    // The boundary retry's remount + suspense wake + owner-form
    // render can exceed the default 1s findBy budget under CI
    // runner load — the same 5s budget the session-change test
    // below carries.
    expect(
      await screen.findByRole('link', {name: 'Edit'}, {timeout: 5000}),
    ).toBeInTheDocument();
  });

  test('re-runs the authenticated fetch when the session changes after a failure', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let authedFails = true;
    // /auth/me follows the session flip: the page decides ownership
    // against the app user id it returns (#877), so the mocked
    // profile must belong to the new session's account, exactly as
    // the real endpoint resolves the presented token.
    let meId = 'user-1';
    server.use(
      publicRecipeHandler,
      http.get(`${API}/api/auth/me`, () =>
        HttpResponse.json({
          id: meId,
          supabaseUid: meId,
          email: 'test@example.com',
          displayName: 'Test User',
          isAdmin: false,
          createdAt: '2024-01-01T00:00:00.000Z',
        }),
      ),
      http.get(`${API}/api/recipes/:id`, ({params}) => {
        if (authedFails) {
          return HttpResponse.json(
            {error: 'Server exploded'},
            {status: 500},
          );
        }
        return HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'user-2',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        });
      }),
    );
    mockUseAuth.mockReturnValue(sessionFor('user-1'));
    const view = await renderPage();
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();

    authedFails = false;
    meId = 'user-2';
    mockUseAuth.mockReturnValue(sessionFor('user-2'));
    view.rerender(
      <Routes>
        <Route path="/recipe/:id/:slug" element={<RecipeDetailPage />} />
      </Routes>,
    );

    // The session-change refetch + owner-form render can exceed the
    // default 1s findBy timeout under CI runner load (timed out at
    // ~1.7–2.0s wall on two consecutive runs, 2026-12-05) — give this
    // final assertion a 5s budget.
    expect(
      await screen.findByRole('link', {name: 'Edit'}, {timeout: 5000}),
    ).toBeInTheDocument();
  });

  test('still serves the guest form from the public fetch when the authenticated fetch answers 404', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      publicRecipeHandler,
      http.get(`${API}/api/recipes/:id`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );
    mockUseAuth.mockReturnValue(sessionFor('user-1'));

    await renderPage();

    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    expect(
      await screen.findByText('Mix dry ingredients'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Something went wrong'),
    ).not.toBeInTheDocument();
    await waitFor(() => {
      expect(mockLogger.warn).not.toHaveBeenCalledWith(
        'recipe_detail.authed_fetch_failed',
        expect.anything(),
      );
    });
  });

  test('serves the owner form when the authenticated fetch succeeds (control)', async () => {
    server.use(publicRecipeHandler, authedRecipeHandler('user-1'));
    mockUseAuth.mockReturnValue(sessionFor('user-1'));

    await renderPage();

    // The owner decision now also waits on the /auth/me lookup
    // (#877), one more sequential fetch before the owner form
    // renders — give the assertion the same 5s budget the
    // session-change test above carries for CI runner load.
    expect(
      await screen.findByRole('link', {name: 'Edit'}, {timeout: 5000}),
    ).toBeInTheDocument();
  });
});

describe('RecipeDetailPage session-change refetch (#1229 coverage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('re-runs the authenticated fetch on session change while the decision stays mounted', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let authedFails = true;
    let authedFetches = 0;
    let meId = 'user-1';
    server.use(
      publicRecipeHandler,
      http.get(`${API}/api/auth/me`, () =>
        HttpResponse.json({
          id: meId,
          supabaseUid: meId,
          email: 'test@example.com',
          displayName: 'Test User',
          isAdmin: false,
          createdAt: '2024-01-01T00:00:00.000Z',
        }),
      ),
      http.get(`${API}/api/recipes/:id`, ({params}) => {
        authedFetches += 1;
        if (authedFails) {
          return HttpResponse.json(
            {error: 'Server exploded'},
            {status: 500},
          );
        }
        return HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'user-2',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        });
      }),
    );
    mockUseAuth.mockReturnValue(sessionFor('user-1'));
    const queryClient = makeQueryClient();
    // Pre-seed the new session's current-user read so the decision
    // does not unmount behind the current-user layer's Suspense
    // fallback when the session flips — the session-change effect
    // under test lives in the mounted decision.
    queryClient.setQueryData(queryKeys.currentUser('user-2'), {
      id: 'user-2',
      supabaseUid: 'user-2',
      email: 'test@example.com',
      displayName: 'Test User',
      isAdmin: false,
      createdAt: '2024-01-01T00:00:00.000Z',
    });
    const view = await renderWithProviders(
      <Routes>
        <Route path="/recipe/:id/:slug" element={<RecipeDetailPage />} />
      </Routes>,
      {
        route: '/recipe/recipe-uuid-1/test-recipe',
        withAuth: false,
        queryClient,
      },
    );
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    const fetchesBeforeFlip = authedFetches;

    authedFails = false;
    meId = 'user-2';
    mockUseAuth.mockReturnValue(sessionFor('user-2'));
    view.rerender(
      <Routes>
        <Route path="/recipe/:id/:slug" element={<RecipeDetailPage />} />
      </Routes>,
    );

    expect(
      await screen.findByRole('link', {name: 'Edit'}, {timeout: 10000}),
    ).toBeInTheDocument();
    expect(authedFetches).toBeGreaterThan(fetchesBeforeFlip);
  });

  test('does not refetch on session change when the authenticated fetch did not fail, and tolerates sign-out', async () => {
    server.use(
      publicRecipeHandler,
      http.get(`${API}/api/auth/me`, ({request}) => {
        const id = request.headers
          .get('authorization')
          ?.includes('user-2')
          ? 'user-2'
          : 'user-1';
        return HttpResponse.json({
          id,
          supabaseUid: id,
          email: 'test@example.com',
          displayName: 'Test User',
          isAdmin: false,
          createdAt: '2024-01-01T00:00:00.000Z',
        });
      }),
      http.get(`${API}/api/recipes/:id`, ({params}) =>
        HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'user-1',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        }),
      ),
    );
    mockUseAuth.mockReturnValue(sessionFor('user-1'));
    const queryClient = makeQueryClient();
    queryClient.setQueryData(queryKeys.currentUser('user-2'), {
      id: 'user-2',
      supabaseUid: 'user-2',
      email: 'test@example.com',
      displayName: 'Test User',
      isAdmin: false,
      createdAt: '2024-01-01T00:00:00.000Z',
    });
    const routes = () => (
      <Routes>
        <Route path="/recipe/:id/:slug" element={<RecipeDetailPage />} />
      </Routes>
    );
    const view = await renderWithProviders(routes(), {
      route: '/recipe/recipe-uuid-1/test-recipe',
      withAuth: false,
      queryClient,
    });
    expect(
      await screen.findByRole('link', {name: 'Edit'}, {timeout: 5000}),
    ).toBeInTheDocument();

    // Session flips to a different user with no authed error in
    // flight: the session-change effect updates its ref and does
    // not refetch (the new session's own layers fetch their keys).
    mockUseAuth.mockReturnValue(sessionFor('user-2'));
    view.rerender(routes());
    await waitFor(() => {
      expect(
        screen.queryByText('Something went wrong'),
      ).not.toBeInTheDocument();
    });

    // Sign-out: the session user id goes away entirely; the effect
    // must tolerate the falsy id without refetching or erroring.
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    view.rerender(routes());
    await waitFor(() => {
      expect(
        screen.queryByText('Something went wrong'),
      ).not.toBeInTheDocument();
    });
  });

  test('retry on the app route refetches the authenticated read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let authedFails = true;
    let authedFetches = 0;
    server.use(
      http.get(`${API}/api/auth/me`, () =>
        HttpResponse.json({
          id: 'user-1',
          supabaseUid: 'user-1',
          email: 'test@example.com',
          displayName: 'Test User',
          isAdmin: false,
          createdAt: '2024-01-01T00:00:00.000Z',
        }),
      ),
      http.get(`${API}/api/recipes/:id`, ({params}) => {
        authedFetches += 1;
        if (authedFails) {
          return HttpResponse.json(
            {error: 'Server exploded'},
            {status: 500},
          );
        }
        return HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'user-1',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        });
      }),
    );
    mockUseAuth.mockReturnValue(sessionFor('user-1'));
    await renderWithProviders(
      <Routes>
        <Route path="/recipes/:recipeId" element={<RecipeDetailPage />} />
      </Routes>,
      {route: '/recipes/recipe-uuid-1', withAuth: false},
    );
    const retry = await screen.findByRole(
      'button',
      {name: 'Try again'},
      {timeout: 5000},
    );
    const fetchesBeforeRetry = authedFetches;
    authedFails = false;
    await userEvent.click(retry);
    // The app-route arm of the retry callback refetches the
    // authenticated read only (no public refetch on this route).
    await waitFor(
      () => {
        expect(authedFetches).toBeGreaterThan(fetchesBeforeRetry);
      },
      {timeout: 5000},
    );
  });

  test('runs the up-front current-user prefetch when its cache entry is stale', async () => {
    const meSpy = vi
      .spyOn(eciperay.auth, 'me')
      .mockResolvedValue({
        id: 'user-1',
        supabaseUid: 'user-1',
        email: 'test@example.com',
        displayName: 'Test User',
        isAdmin: false,
        createdAt: '2024-01-01T00:00:00.000Z',
      } as never);
    try {
      server.use(publicRecipeHandler, authedRecipeHandler('user-1'));
      mockUseAuth.mockReturnValue(sessionFor('user-1'));
      // A staleTime-0 client: the seeded current-user entry is stale
      // at mount, so the unified page's up-front prefetch (not just
      // the layer's own read) must execute its queryFn.
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {retry: false, gcTime: 60_000, staleTime: 0},
        },
      });
      queryClient.setQueryData(queryKeys.currentUser('user-1'), {
        id: 'user-1',
        supabaseUid: 'user-1',
        email: 'test@example.com',
        displayName: 'Test User',
        isAdmin: false,
        createdAt: '2024-01-01T00:00:00.000Z',
      });
      await renderWithProviders(
        <Routes>
          <Route path="/recipe/:id/:slug" element={<RecipeDetailPage />} />
        </Routes>,
        {
          route: '/recipe/recipe-uuid-1/test-recipe',
          withAuth: false,
          queryClient,
        },
      );
      expect(
        await screen.findByRole('link', {name: 'Edit'}, {timeout: 5000}),
      ).toBeInTheDocument();
      await waitFor(() => {
        expect(meSpy).toHaveBeenCalled();
      });
    } finally {
      meSpy.mockRestore();
    }
  });
});

describe('RecipeDetailPage app-route session change + prefetch rerun (#1229 coverage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('re-runs the authenticated fetch when the session changes after a failure on the app route', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let authedFails = true;
    let authedFetches = 0;
    server.use(
      http.get(`${API}/api/auth/me`, () =>
        HttpResponse.json({
          id: 'user-2',
          supabaseUid: 'user-2',
          email: 'test@example.com',
          displayName: 'Test User',
          isAdmin: false,
          createdAt: '2024-01-01T00:00:00.000Z',
        }),
      ),
      http.get(`${API}/api/recipes/:id`, ({params}) => {
        authedFetches += 1;
        if (authedFails) {
          return HttpResponse.json(
            {error: 'Server exploded'},
            {status: 500},
          );
        }
        return HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'user-2',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        });
      }),
    );
    mockUseAuth.mockReturnValue(sessionFor('user-1'));
    const queryClient = makeQueryClient();
    // Pre-seed the new session's current-user read so the decision
    // does not unmount behind the current-user layer's Suspense
    // fallback when the session flips — the session-change effect
    // under test lives in the mounted decision. On the app route no
    // public layer suspends on the viewer key either, so the decision
    // stays mounted across the flip.
    queryClient.setQueryData(queryKeys.currentUser('user-2'), {
      id: 'user-2',
      supabaseUid: 'user-2',
      email: 'test@example.com',
      displayName: 'Test User',
      isAdmin: false,
      createdAt: '2024-01-01T00:00:00.000Z',
    });
    const routes = () => (
      <Routes>
        <Route path="/recipes/:recipeId" element={<RecipeDetailPage />} />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>
    );
    const view = await renderWithProviders(routes(), {
      route: '/recipes/recipe-uuid-1',
      withAuth: false,
      queryClient,
    });
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    const fetchesBeforeFlip = authedFetches;

    authedFails = false;
    mockUseAuth.mockReturnValue(sessionFor('user-2'));
    view.rerender(routes());

    expect(
      await screen.findByRole('link', {name: 'Edit'}, {timeout: 10000}),
    ).toBeInTheDocument();
    expect(authedFetches).toBeGreaterThan(fetchesBeforeFlip);
  });

  test('does not refetch on session change when the authenticated fetch succeeded on the app route', async () => {
    let authedFetches = 0;
    server.use(
      http.get(`${API}/api/auth/me`, ({request}) => {
        const id = request.headers
          .get('authorization')
          ?.includes('user-2')
          ? 'user-2'
          : 'user-1';
        return HttpResponse.json({
          id,
          supabaseUid: id,
          email: 'test@example.com',
          displayName: 'Test User',
          isAdmin: false,
          createdAt: '2024-01-01T00:00:00.000Z',
        });
      }),
      http.get(`${API}/api/recipes/:id`, ({params}) => {
        authedFetches += 1;
        return HttpResponse.json({
          ...makeRecipeDetail({
            id: params['id'] as string,
            userId: 'user-1',
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        });
      }),
    );
    mockUseAuth.mockReturnValue(sessionFor('user-1'));
    const queryClient = makeQueryClient();
    // Pre-seed the new session's current-user read so the decision
    // does not unmount behind the current-user layer's Suspense
    // fallback when the session flips — the session-change effect
    // under test lives in the mounted decision. On the app route no
    // public layer suspends on the viewer key either, so the decision
    // stays mounted across the flip (the public-route twin of this
    // scenario remounts the decision behind the public layer, which
    // is why this false branch is only reachable here).
    queryClient.setQueryData(queryKeys.currentUser('user-2'), {
      id: 'user-2',
      supabaseUid: 'user-2',
      email: 'test@example.com',
      displayName: 'Test User',
      isAdmin: false,
      createdAt: '2024-01-01T00:00:00.000Z',
    });
    const routes = () => (
      <Routes>
        <Route path="/recipes/:recipeId" element={<RecipeDetailPage />} />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>
    );
    const view = await renderWithProviders(routes(), {
      route: '/recipes/recipe-uuid-1',
      withAuth: false,
      queryClient,
    });
    expect(
      await screen.findByRole('link', {name: 'Edit'}, {timeout: 5000}),
    ).toBeInTheDocument();
    const fetchesBeforeFlip = authedFetches;

    // Session flips to a different user with the authenticated fetch
    // settled successfully: the session-change effect updates its ref
    // and must not refetch — there is no failed fetch to re-run.
    mockUseAuth.mockReturnValue(sessionFor('user-2'));
    view.rerender(routes());

    // The decision re-settles for the new viewer: the recipe is no
    // longer theirs, so the owner form's Edit link goes away, with
    // no error state and no extra authenticated fetch.
    await waitFor(() => {
      expect(screen.queryByRole('link', {name: 'Edit'})).not.toBeInTheDocument();
    });
    expect(
      screen.queryByText('Something went wrong'),
    ).not.toBeInTheDocument();
    expect(authedFetches).toBe(fetchesBeforeFlip);
  });

  test('runs the up-front current-user prefetch queryFn when the prefetch effect re-runs on a settled stale entry', async () => {
    const meSpy = vi
      .spyOn(eciperay.auth, 'me')
      .mockResolvedValue({
        id: 'user-1',
        supabaseUid: 'user-1',
        email: 'test@example.com',
        displayName: 'Test User',
        isAdmin: false,
        createdAt: '2024-01-01T00:00:00.000Z',
      } as never);
    try {
      server.use(publicRecipeHandler, authedRecipeHandler('user-1'));
      mockUseAuth.mockReturnValue(sessionFor('user-1'));
      // A staleTime-0 client: on mount the current-user layer starts
      // the read and the host's up-front prefetch dedupes onto it;
      // when the prefetch effect re-runs (a new session object for
      // the same user) with the entry settled and stale, the
      // prefetch itself must execute its queryFn.
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {retry: false, gcTime: 60_000, staleTime: 0},
        },
      });
      queryClient.setQueryData(queryKeys.currentUser('user-1'), {
        id: 'user-1',
        supabaseUid: 'user-1',
        email: 'test@example.com',
        displayName: 'Test User',
        isAdmin: false,
        createdAt: '2024-01-01T00:00:00.000Z',
      });
      const routes = () => (
        <Routes>
          <Route path="/recipe/:id/:slug" element={<RecipeDetailPage />} />
        </Routes>
      );
      const view = await renderWithProviders(routes(), {
        route: '/recipe/recipe-uuid-1/test-recipe',
        withAuth: false,
        queryClient,
      });
      expect(
        await screen.findByRole('link', {name: 'Edit'}, {timeout: 5000}),
      ).toBeInTheDocument();
      await waitFor(() => {
        expect(meSpy.mock.calls.length).toBeGreaterThan(0);
      });
      const callsBeforeRerun = meSpy.mock.calls.length;
      mockUseAuth.mockReturnValue(sessionFor('user-1'));
      view.rerender(routes());
      await waitFor(
        () => {
          expect(meSpy.mock.calls.length).toBeGreaterThan(callsBeforeRerun);
        },
        {timeout: 5000},
      );
    } finally {
      meSpy.mockRestore();
    }
  });
});
