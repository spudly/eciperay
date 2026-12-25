import {screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';
import {vi} from 'vitest';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {RecipeDetailPage} from './RecipeDetailPage.js';

const mockUseAuth = vi.fn();

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {...actual, useAuth: () => mockUseAuth()};
});

const API = 'http://localhost:8080';

/**
 * #877: the public fetch can fire before the session is restored, so
 * it leaves without the viewer's token and the server answers the
 * anonymous view (no `viewerIsOwner`). That response must not keep
 * serving the guest form once the session arrives: the public query
 * is keyed by viewer, so sign-in re-runs the fetch with the token
 * attached, the server flags ownership, and the owner form — with
 * its Edit link — renders. The authenticated fetch is made to fail
 * here so the test isolates the #825 public-response rescue path.
 */
describe('RecipeDetailPage owner upgrade after auth resolves (#877)', () => {
  test('re-fetches the public recipe for the signed-in viewer and renders Edit', async () => {
    // The server flags ownership only for a request that carried the
    // viewer's token; the test flips this when the session arrives,
    // mirroring the token becoming attachable at that moment.
    let viewerTokenAttached = false;
    let publicFetches = 0;
    server.use(
      http.get(`${API}/api/public/recipes/:id/:slug`, async ({params}) => {
        publicFetches += 1;
        const attachedAtRequest = viewerTokenAttached;
        if (!attachedAtRequest) {
          // Hold the anonymous response until the session arrives, so
          // the page is still on its loading state at the flip — the
          // regression under test is which cached response the
          // signed-in viewer is served, not the guest render itself.
          await new Promise<void>(resolve => {
            const timer = setInterval(() => {
              if (viewerTokenAttached) {
                clearInterval(timer);
                resolve();
              }
            }, 10);
          });
        }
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
          ...(attachedAtRequest ? {viewerIsOwner: true} : {}),
        });
      }),
      http.get(`${API}/api/recipes/:id`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );

    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    const view = await renderWithProviders(
      <Routes>
        <Route
          path="/recipe/:id/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>,
      {route: '/recipe/recipe-uuid-1/test-recipe', withAuth: false},
    );

    // The anonymous fetch fires first (no Edit link can come of it:
    // the server saw no viewer token, so it cannot flag ownership).
    await waitFor(() => {
      expect(publicFetches).toBeGreaterThan(0);
    });
    expect(screen.queryByRole('link', {name: 'Edit'})).not.toBeInTheDocument();
    const anonymousFetches = publicFetches;

    viewerTokenAttached = true;
    mockUseAuth.mockReturnValue({
      session: {
        access_token: 'test-token',
        user: {id: 'user-1', email: 'test@example.com'},
      },
      isLoading: false,
    });
    view.rerender(
      <Routes>
        <Route
          path="/recipe/:id/:slug"
          element={<RecipeDetailPage />}
        />
      </Routes>,
    );

    // The session arriving re-runs the layered suspense reads and
    // the owner form renders only after they settle — that wake
    // can exceed the default 1s findBy budget under CI runner
    // load, so it carries the same 5s budget as the
    // session-change test in RecipeDetailPageAuthFallback.test.tsx.
    expect(
      await screen.findByRole('link', {name: 'Edit'}, {timeout: 5000}),
    ).toBeInTheDocument();
    expect(publicFetches).toBeGreaterThan(anonymousFetches);
  });
});
