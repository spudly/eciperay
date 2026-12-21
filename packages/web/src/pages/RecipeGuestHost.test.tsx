import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Route, Routes, useLocation} from 'react-router-dom';
import {vi} from 'vitest';
import type {
  RecipeCommunityRating,
  RecipeStarRating,
} from '@eciperay/types';

import {eciperay} from '../lib/api.js';
import {makeRecipeDetail} from '../test/fixtures/recipe.js';
import {renderWithProviders} from '../test/testUtils.js';

import {RecipeGuestHost, type GuestRecipe} from './RecipeGuestHost.js';

/**
 * Direct-host tests for RecipeGuestHost (#798 tranche A): the guest
 * form's ratings, servings/scale, and missing-ingredient flows,
 * which the route-level suites render but never drive. The guest
 * form's CTA bar (clone / sign-up / get-the-app) was removed by
 * @spudly/ui 16.2 (DS #974), so those flows no longer exist here.
 */

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
};

type GuestOverrides = {
  recipe?: Partial<GuestRecipe>;
  isImagePending?: boolean;
  communityRating?: RecipeCommunityRating | null;
  viewerRating?: RecipeStarRating | null;
  viewerRatingIsStale?: boolean;
};

const renderGuest = async (
  overrides: GuestOverrides = {},
  options: {withAuth?: boolean} = {},
) => {
  const recipe = makeRecipeDetail(overrides.recipe ?? {});
  const utils = await renderWithProviders(
    <>
      <Routes>
        <Route
          path="/"
          element={
            <RecipeGuestHost
              recipe={recipe}
              isImagePending={overrides.isImagePending}
              communityRating={overrides.communityRating}
              viewerRating={overrides.viewerRating}
              viewerRatingIsStale={overrides.viewerRatingIsStale}
            />
          }
        />
        <Route
          path="/signup"
          element={<div>Sign up route</div>}
        />
        <Route
          path="/recipes/:recipeId/:slug"
          element={<div>Cloned recipe</div>}
        />
      </Routes>
      <LocationProbe />
    </>,
    {route: '/', withAuth: options.withAuth ?? true},
  );
  return {recipe, ...utils};
};

describe('RecipeGuestHost (#798 tranche A)', () => {
  test('renders the overview with the image pending (#879)', async () => {
    // The pending flag crosses to the DS page's overview (its
    // skeleton hero); the rest of the overview renders as usual.
    const {recipe, container} = await renderGuest({
      recipe: {imageUrl: null},
      isImagePending: true,
    });
    await waitFor(() => {
      expect(container.textContent).toContain(recipe.title);
    });
  });


  test('renders the ratings as a hero overlay display with no star input', async () => {
    await renderGuest(
      {
        recipe: {imageUrl: 'https://example.com/recipe.jpg'},
        communityRating: {average: 4.4, count: 12, hasStaleRatings: true},
        viewerRating: 3,
        viewerRatingIsStale: true,
      },
    );
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    // @spudly/ui 17 (#1067): the guest host supplies no press
    // intent, so the hero overlay is a plain five-star display row
    // (the viewer's rating wins over the community average) — the
    // old star radio input, count label, and stale hints are gone.
    expect(document.body.textContent?.match(/★/g)).toHaveLength(5);
    expect(
      screen.queryByRole('radio', {name: /Rate \d out of 5 stars/}),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/12/)).not.toBeInTheDocument();
  });

  test('does not rate or clear a rating from the guest page', async () => {
    const putRating = vi.spyOn(eciperay.recipes, 'putRating');
    const deleteRating = vi.spyOn(eciperay.recipes, 'deleteRating');
    await renderGuest({
      recipe: {imageUrl: 'https://example.com/recipe.jpg'},
      viewerRating: 4,
    });
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    // No star input exists to press anymore (#1067): rating entry
    // moved to the log-a-cook flow, which the guest page lacks.
    expect(
      screen.queryByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    ).not.toBeInTheDocument();
    expect(putRating).not.toHaveBeenCalled();
    expect(deleteRating).not.toHaveBeenCalled();
  });

  test('marks an ingredient missing, shows substitutions, and unmarks it', async () => {
    const substitutions = vi.spyOn(eciperay.ai, 'substitutions');
    await renderGuest();
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();

    await userEvent.click(screen.getByText(/2 cups Flour/));
    // The substitutions lookup fires for the missing ingredient and
    // its suggestions render in the panel.
    expect(
      await screen.findByText('Soy sauce, Miso'),
    ).toBeInTheDocument();
    expect(substitutions).toHaveBeenCalledWith('recipe-uuid-1', ['Flour']);

    // Pressing the ingredient again unmarks it and the panel clears.
    await userEvent.click(screen.getByText(/2 cups Flour/));
    await waitFor(() => {
      expect(screen.queryByText('Soy sauce, Miso')).not.toBeInTheDocument();
    });
  });

  test('keeps the page rendered when the substitutions lookup fails', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.spyOn(eciperay.ai, 'substitutions').mockRejectedValue(
      new Error('substitutions unavailable'),
    );
    await renderGuest();
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();

    await userEvent.click(screen.getByText(/2 cups Flour/));
    // The old gated query left the section empty on failure and
    // rendered no error UI; the suspense conversion's error
    // boundary fallback preserves that — the page (and the marked
    // ingredient's hint) stays, with no suggestions panel.
    expect(
      await screen.findByText(/Tap an ingredient to mark it missing/),
    ).toBeInTheDocument();
    expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    expect(screen.queryByText('Soy sauce, Miso')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('marks ingredients missing without a substitutions lookup when signed out', async () => {
    const substitutions = vi.spyOn(eciperay.ai, 'substitutions');
    await renderGuest({}, {withAuth: false});
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();

    await userEvent.click(screen.getByText(/2 cups Flour/));
    // The missing state registers (the hint appears) but the account-
    // only lookup stays off for a signed-out visitor.
    expect(
      await screen.findByText(/Tap an ingredient to mark it missing/),
    ).toBeInTheDocument();
    expect(substitutions).not.toHaveBeenCalled();
    expect(screen.queryByText('Soy sauce, Miso')).not.toBeInTheDocument();
  });

  test('scales servings with the stepper and the scale presets', async () => {
    await renderGuest();
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    expect(screen.getByText(/2 cups Flour/)).toBeInTheDocument();

    // @spudly/ui 17 (#1067): the stepper and scale presets live
    // in the DS servings sheet — open it via the servings badge.
    await userEvent.click(screen.getByRole('button', {
          name: 'Servings and scale, currently 4 servings',
        }));
    // One step up: 5 servings is a custom 1.25 ratio (no preset), so
    // the scale value re-derives as the plain ratio.
    await userEvent.click(
      screen.getByRole('button', {name: 'Increase Servings'}),
    );
    expect(await screen.findByText(/2 ½ cups Flour/)).toBeInTheDocument();

    // A preset chip applies its multiplier directly.
    await userEvent.click(screen.getByRole('button', {name: '2×'}));
    expect(await screen.findByText(/4 cups Flour/)).toBeInTheDocument();

    // Stepping back down keeps the selection bookkeeping consistent.
    await userEvent.click(
      screen.getByRole('button', {name: 'Decrease Servings'}),
    );
    expect(await screen.findByText(/3 ½ cups Flour/)).toBeInTheDocument();
  });

  test('re-derives the scale value when the recipe servings change under a selection', async () => {
    const {recipe, rerender} = await renderGuest();
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', {
          name: 'Servings and scale, currently 4 servings',
        }));
    await userEvent.click(screen.getByRole('button', {name: '2×'}));
    expect(await screen.findByText(/4 cups Flour/)).toBeInTheDocument();

    // The same host now serves a recipe whose base servings differ:
    // the recorded selection was made against the old base, so the
    // scale value derives from the servings that actually apply.
    rerender(
      <>
        <Routes>
          <Route
            path="/"
            element={
              <RecipeGuestHost recipe={{...recipe, servings: 6}} />
            }
          />
        </Routes>
        <LocationProbe />
      </>,
    );
    // The applied servings (8) survive, but they are no longer a 2×
    // scale of the new base, so the old scaled line is gone.
    await waitFor(() => {
      expect(screen.queryByText(/4 cups Flour/)).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Flour/)).toBeInTheDocument();
  });

  test('renders tips and omits the time labels when prep and cook times are absent', async () => {
    await renderGuest({
      recipe: {
        tips: ['Rest the dough overnight'],
        prepTimeMin: null,
        cookTimeMin: null,
        totalTimeMin: null,
      },
    });
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    expect(
      screen.getByText('Tip: Rest the dough overnight'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/15m/)).not.toBeInTheDocument();
    expect(screen.queryByText(/30m/)).not.toBeInTheDocument();
  });

});
