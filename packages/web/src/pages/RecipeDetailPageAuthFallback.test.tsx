import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';
import {vi} from 'vitest';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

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
