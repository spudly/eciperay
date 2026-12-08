import {useAuth} from '@eciperay/client';
import {waitFor} from '@testing-library/react-native';
import React from 'react';

import {
  makeRecipeDetail,
  makeRecipeVersionSummary,
  VERSION_ID,
} from '../../__tests__/fixtures/recipe';
import {makeQueryClient, renderWithProviders} from '../../__tests__/testUtils';
import {eciperay} from '../../lib/api';

import {RecipeDetailView} from './RecipeDetailView';

jest.mock('../../lib/api');
jest.mock('@eciperay/client', () => ({
  ...jest.requireActual('@eciperay/client'),
  useAuth: jest.fn(),
}));

const mockUseAuth = useAuth as jest.Mock;
const mockMe = eciperay.auth.me as jest.Mock;
const mockNutrition = eciperay.ai.nutrition as jest.Mock;
const mockSubstitutions = eciperay.ai.substitutions as jest.Mock;
const mockListCookLogs = eciperay.cookLogs.list as jest.Mock;
const mockListComments = eciperay.recipes.listComments as jest.Mock;
const mockPutRating = eciperay.recipes.putRating as jest.Mock;
const mockDeleteRating = eciperay.recipes.deleteRating as jest.Mock;
const mockCreateVersion = eciperay.versions.create as jest.Mock;
const mockActivateVersion = eciperay.versions.activate as jest.Mock;
const mockCreateCookLog = eciperay.cookLogs.create as jest.Mock;

/**
 * Variant matrix for the recipe detail page, native host (#840).
 *
 * Enumerated like the web matrix: every viewer variant in
 * `VIEWER_VARIANTS` must have a case, and the completeness test
 * fails loudly when one is missing.
 *
 * Composition contract on native: the app is auth-gated at the root
 * navigator (a signed-out viewer gets the auth flow, never this
 * page), and this host renders the DS page's owner form. The variant
 * axes the host itself decides are ownership and session:
 * - owner → owner warnings (the fixture's Flour is mentioned by no
 *   step, so the owner sees the warning), the ratings overlay press
 *   target, and the owner actions (Edit / Delete).
 * - signed-in non-owner → NO owner warnings, but the ratings
 *   overlay press target still renders (ratings are a signed-in
 *   treatment).
 * - signed-out (session null, e.g. an expired session reaching the
 *   view) → NO owner warnings and NO ratings press target; the
 *   hero overlay is a plain display row.
 *
 * @spudly/ui 17 (#1067): the ratings treatment is the hero overlay
 * — one press target carrying the rating's accessible name when
 * the host supplies a press intent (signed-in), a display row
 * otherwise. The old "No community ratings yet" line and the
 * viewer star input are gone.
 */
const VIEWER_VARIANTS = ['owner', 'signed-in-non-owner', 'signed-out'] as const;
type ViewerVariant = (typeof VIEWER_VARIANTS)[number];

const OWNER_ID = 'user-uuid-1';
const WARNING_TEXT = /is on the ingredient list, but no step mentions it\./;

type MatrixCase = {
  variant: ViewerVariant;
  sessionUserId: string | null;
  expectWarning: boolean;
  expectRatingPressTarget: boolean;
  expectOwnerActions: boolean | null;
};

const MATRIX: MatrixCase[] = [
  {
    variant: 'owner',
    sessionUserId: OWNER_ID,
    expectWarning: true,
    expectRatingPressTarget: true,
    expectOwnerActions: true,
  },
  {
    variant: 'signed-in-non-owner',
    sessionUserId: 'other-user',
    expectWarning: false,
    expectRatingPressTarget: true,
    expectOwnerActions: null,
  },
  {
    variant: 'signed-out',
    sessionUserId: null,
    expectWarning: false,
    expectRatingPressTarget: false,
    expectOwnerActions: null,
  },
];

describe('RecipeDetailView viewer variant matrix (#840, native)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListComments.mockResolvedValue([]);
    mockListCookLogs.mockResolvedValue([]);
    mockPutRating.mockResolvedValue({});
    mockDeleteRating.mockResolvedValue({});
    mockCreateVersion.mockResolvedValue({});
    mockActivateVersion.mockResolvedValue(undefined);
    mockCreateCookLog.mockResolvedValue({});
    mockSubstitutions.mockResolvedValue([]);
    mockNutrition.mockResolvedValue({
      calories: 250,
      proteinG: 10,
      carbsG: 30,
      fatG: 8,
      fiberG: 4,
      sodiumMg: 500,
      disclaimer: 'Estimate only',
    });
  });

  test.each(MATRIX)(
    '$variant',
    async ({sessionUserId, expectWarning, expectRatingPressTarget, expectOwnerActions}) => {
      mockUseAuth.mockReturnValue({
        session: sessionUserId
          ? {user: {id: sessionUserId, email: 'test@example.com'}}
          : null,
      });
      // Ownership is decided against the /auth/me app user id (#877),
      // so the matrix must vary it per viewer: the owner case resolves
      // the recipe owner's id, everyone else a different id. Signed-out
      // has no session, so the query is disabled and this is unused.
      mockMe.mockResolvedValue({
        id: sessionUserId ?? 'other-user',
        supabaseUid: sessionUserId ?? 'other-user',
        email: 'test@example.com',
        displayName: 'Test User',
        isAdmin: false,
        createdAt: '2024-01-01T00:00:00.000Z',
      });
      // The instruction override mirrors the existing owner-warning
      // tests in RecipeDetailView.test.tsx: step 1 references Flour
      // (i-1) only, so Salt (i-2) is the unmentioned ingredient the
      // owner warning names.
      const recipe = makeRecipeDetail({
        userId: OWNER_ID,
        // The hero ratings overlay renders only over a hero image.
        imageUrl: 'https://example.com/recipe.jpg',
        instructions: [
          {
            id: 'ins-1',
            recipeVersionId: VERSION_ID,
            stepNumber: 1,
            kind: 'step',
            title: null,
            body: 'Mix dry ingredients',
            estimatedDurationMin: null,
            ingredientReferences: ['i-1'],
          },
          {
            id: 'ins-2',
            recipeVersionId: VERSION_ID,
            stepNumber: 2,
            kind: 'step',
            title: null,
            body: 'Bake at 350°F',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
        ],
      });
      const utils = await renderWithProviders(
        <RecipeDetailView
          recipe={recipe}
          displayRecipe={recipe}
          versions={[makeRecipeVersionSummary()]}
          currentServings={recipe.servings}
          scaleFactor={1}
          onServingsChange={jest.fn()}
          onDelete={jest.fn()}
          onViewVersion={jest.fn()}
          onEditVersion={jest.fn()}
        />,
        makeQueryClient(),
      );
      expect(await utils.findByText('Test Recipe')).toBeTruthy();
      if (expectWarning) {
        expect(await utils.findByText(WARNING_TEXT)).toBeTruthy();
      } else {
        await waitFor(() => {
          expect(utils.queryByText(WARNING_TEXT)).toBeNull();
        });
      }
      if (expectRatingPressTarget) {
        // No personal or community rating in the fixture, so the
        // overlay's press target carries the community label.
        expect(utils.getByLabelText('Community rating')).toBeTruthy();
      } else {
        expect(utils.queryByLabelText('Community rating')).toBeNull();
      }
      if (expectOwnerActions) {
        expect(await utils.findByText('Edit')).toBeTruthy();
        expect(await utils.findByText('Delete')).toBeTruthy();
      }
    },
  );

  test('the matrix enumerates every viewer variant', () => {
    const covered = new Set(MATRIX.map(entry => entry.variant));
    expect([...covered].sort()).toEqual([...VIEWER_VARIANTS].sort());
  });
});
