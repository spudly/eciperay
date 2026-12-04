import {screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {RecipeDetailPage} from './RecipeDetailPage.js';

/**
 * Variant matrix for the recipe detail page, web host (#840).
 *
 * The matrix is ENUMERATED: every viewer variant in
 * `VIEWER_VARIANTS` must have at least one case below, and the
 * completeness test at the bottom fails loudly when a variant has
 * no case — a new variant case must not drift in silently the way
 * the owner-viewing-own-public-recipe case did before #825.
 *
 * Composition contract (the unified host, #649):
 * - owner → the owner form (RecipeDetailHost): Delete / Edit /
 *   version history, no guest actions.
 * - signed-in non-owner → the guest form's signed-in variant
 *   (RecipeGuestHost): Save a copy, no owner actions, no sign-up CTA.
 * - signed-out → the guest form's signed-out variant: sign-up CTA
 *   and Clone-this-recipe (which routes to sign-up), no Save a copy,
 *   no owner actions.
 */
const VIEWER_VARIANTS = ['owner', 'signed-in-non-owner', 'signed-out'] as const;
type ViewerVariant = (typeof VIEWER_VARIANTS)[number];

const API = 'http://localhost:8080';

type MatrixCase = {
  variant: ViewerVariant;
  scenario: string;
  route: string;
  withAuth: boolean;
  setup?: () => void;
  /** Accessible names of buttons that MUST render. */
  presentButtons: string[];
  /** Accessible names of buttons that must NOT render. */
  absentButtons: string[];
};

const authedDetail = (userId: string) =>
  http.get(`${API}/api/recipes/:id`, ({params}) =>
    HttpResponse.json({
      ...makeRecipeDetail({id: params['id'] as string, userId}),
      communityRating: null,
      viewerRating: null,
      viewerRatingIsStale: false,
    }),
  );

const MATRIX: MatrixCase[] = [
  {
    variant: 'owner',
    scenario: 'public route, authenticated fetch serves the own recipe',
    route: '/recipe/recipe-uuid-1/test-recipe',
    withAuth: true,
    presentButtons: ['Delete'],
    absentButtons: ['Save a copy', 'Sign up free'],
  },
  {
    variant: 'owner',
    scenario:
      'public route, authenticated fetch fails but the public response flags ownership (#825)',
    route: '/recipe/recipe-uuid-1/test-recipe',
    withAuth: true,
    setup: () => {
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
    },
    presentButtons: ['Delete'],
    absentButtons: ['Save a copy', 'Sign up free'],
  },
  {
    variant: 'owner',
    scenario: 'app route, authenticated fetch serves the own recipe',
    route: '/recipes/recipe-uuid-1/test-recipe',
    withAuth: true,
    presentButtons: ['Delete'],
    absentButtons: ['Save a copy', 'Sign up free'],
  },
  {
    variant: 'signed-in-non-owner',
    scenario: 'public route, recipe owned by someone else',
    route: '/recipe/recipe-uuid-1/test-recipe',
    withAuth: true,
    setup: () => {
      server.use(authedDetail('other-user'));
    },
    presentButtons: ['Save a copy'],
    absentButtons: ['Delete', 'Sign up free'],
  },
  {
    variant: 'signed-in-non-owner',
    scenario: 'app route, recipe owned by someone else',
    route: '/recipes/recipe-uuid-1/test-recipe',
    withAuth: true,
    setup: () => {
      server.use(authedDetail('other-user'));
    },
    presentButtons: ['Save a copy'],
    absentButtons: ['Delete', 'Sign up free'],
  },
  {
    variant: 'signed-out',
    scenario: 'public route, no session',
    route: '/recipe/recipe-uuid-1/test-recipe',
    withAuth: false,
    presentButtons: ['Sign up free', 'Clone this recipe'],
    absentButtons: ['Delete', 'Save a copy'],
  },
];

describe('RecipeDetailPage viewer variant matrix (#840, web)', () => {
  test.each(MATRIX)(
    '$variant — $scenario',
    async ({route, withAuth, setup, presentButtons, absentButtons}) => {
      setup?.();
      const isPublic = route.startsWith('/recipe/');
      await renderWithProviders(
        <Routes>
          {isPublic ? (
            <Route
              path="/recipe/:id/:slug"
              element={<RecipeDetailPage />}
            />
          ) : (
            <Route
              path="/recipes/:recipeId/:slug"
              element={<RecipeDetailPage />}
            />
          )}
        </Routes>,
        {route, withAuth},
      );
      // Explicit timeouts, sized for a loaded CI runner: the guest
      // form's render is CPU-heavy under full-suite parallelism and
      // its CTA bar settled after the default 1s (and, on a busy
      // runner, a 5s) async-query timeout even though the title was
      // already on screen. 4s + 10s stays inside the suite's 15s
      // test timeout.
      await waitFor(
        () => {
          expect(screen.getByText('Test Recipe')).toBeInTheDocument();
        },
        {timeout: 4000},
      );
      for (const name of presentButtons) {
        expect(
          await screen.findByRole('button', {name}, {timeout: 10000}),
        ).toBeInTheDocument();
      }
      for (const name of absentButtons) {
        expect(
          screen.queryByRole('button', {name}),
        ).not.toBeInTheDocument();
      }
    },
  );

  test('the matrix enumerates every viewer variant', () => {
    const covered = new Set(MATRIX.map(entry => entry.variant));
    expect([...covered].sort()).toEqual([...VIEWER_VARIANTS].sort());
  });
});
