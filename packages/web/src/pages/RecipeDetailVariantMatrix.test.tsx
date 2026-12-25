import {screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';
import {vi} from 'vitest';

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
 *   version history, no guest actions. Edit is asserted as a link
 *   for every owner case — before #877 the owner cases asserted
 *   only Delete, so a missing Edit shipped.
 * - signed-in non-owner → the guest form's signed-in variant
 *   (RecipeGuestHost), no owner actions.
 * - signed-out → the guest form's signed-out variant, no owner
 *   actions.
 * - Since @spudly/ui 16.2 (DS #974) the guest form carries no CTA
 *   bar at all, for either guest variant: no Save a copy, no
 *   Sign up free, and no Clone this recipe — those buttons are
 *   asserted ABSENT below, mirroring RecipeDetailPage.test.tsx as
 *   updated by #837. The guest cases keep a positive assertion
 *   (the recipe title wait in the test body, plus an instruction
 *   body in `presentTexts`) so they still prove the guest form
 *   rendered.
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
  /** Accessible names of links that MUST render. */
  presentLinks?: string[];
  /** Accessible names of links that must NOT render. */
  absentLinks?: string[];
  /** Text content that MUST render (positive render proof). */
  presentTexts?: string[];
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
    presentLinks: ['Edit'],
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
    presentLinks: ['Edit'],
    absentButtons: ['Save a copy', 'Sign up free'],
  },
  {
    variant: 'owner',
    scenario: 'app route, authenticated fetch serves the own recipe',
    route: '/recipes/recipe-uuid-1/test-recipe',
    withAuth: true,
    presentButtons: ['Delete'],
    presentLinks: ['Edit'],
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
    presentButtons: [],
    absentLinks: ['Edit'],
    absentButtons: [
      'Delete',
      'Save a copy',
      'Sign up free',
      'Clone this recipe',
    ],
    presentTexts: ['Mix dry ingredients'],
  },
  {
    variant: 'signed-in-non-owner',
    scenario: 'app route, recipe owned by someone else',
    route: '/recipes/recipe-uuid-1/test-recipe',
    withAuth: true,
    setup: () => {
      server.use(authedDetail('other-user'));
    },
    presentButtons: [],
    absentLinks: ['Edit'],
    absentButtons: [
      'Delete',
      'Save a copy',
      'Sign up free',
      'Clone this recipe',
    ],
    presentTexts: ['Mix dry ingredients'],
  },
  {
    variant: 'signed-out',
    scenario: 'public route, no session',
    route: '/recipe/recipe-uuid-1/test-recipe',
    withAuth: false,
    presentButtons: [],
    absentLinks: ['Edit'],
    absentButtons: [
      'Delete',
      'Save a copy',
      'Sign up free',
      'Clone this recipe',
    ],
    presentTexts: ['Mix dry ingredients'],
  },
];

describe('RecipeDetailPage viewer variant matrix (#840, web)', () => {
  test.each(MATRIX)(
    '$variant — $scenario',
    async ({
      scenario,
      route,
      withAuth,
      setup,
      presentButtons,
      absentButtons,
      presentLinks,
      absentLinks,
      presentTexts,
    }) => {
      // The authenticated-fetch-fails case throws to the page's error
      // boundary, which React logs; the repo's test setup fails on
      // console.error, so suppress it for that case.
      if (scenario.includes('authenticated fetch fails')) {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
      }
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
      await waitFor(() => {
        expect(screen.getByText('Test Recipe')).toBeInTheDocument();
      });
      for (const text of presentTexts ?? []) {
        expect(await screen.findByText(text)).toBeInTheDocument();
      }
      for (const name of presentButtons) {
        expect(
          await screen.findByRole('button', {name}),
        ).toBeInTheDocument();
      }
      for (const name of absentButtons) {
        expect(
          screen.queryByRole('button', {name}),
        ).not.toBeInTheDocument();
      }
      for (const name of presentLinks ?? []) {
        expect(await screen.findByRole('link', {name})).toBeInTheDocument();
      }
      for (const name of absentLinks ?? []) {
        expect(screen.queryByRole('link', {name})).not.toBeInTheDocument();
      }
    },
  );

  test('the matrix enumerates every viewer variant', () => {
    const covered = new Set(MATRIX.map(entry => entry.variant));
    expect([...covered].sort()).toEqual([...VIEWER_VARIANTS].sort());
  });
});
