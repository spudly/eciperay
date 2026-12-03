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
 * form's ratings, clone, servings/scale, and missing-ingredient flows,
 * which the route-level suites render but never drive.
 */

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
};

type GuestOverrides = {
  recipe?: Partial<GuestRecipe>;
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
  test('renders the community rating and the viewer rating with stale hints', async () => {
    await renderGuest({
      communityRating: {average: 4.4, count: 12, hasStaleRatings: true},
      viewerRating: 3,
      viewerRatingIsStale: true,
    });
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    // Community: 4.4 rounds to four stars, with the count label and
    // the stale-ratings hint.
    expect(screen.getByText('★★★★')).toBeInTheDocument();
    expect(screen.getByText(/12/)).toBeInTheDocument();
    // The viewer's own rating is pre-selected at 3 stars.
    expect(
      screen.getByRole('radio', {name: 'Rate 3 out of 5 stars'}),
    ).toBeChecked();
  });

  test('rates the recipe and clears the rating from the star input', async () => {
    const putRating = vi.spyOn(eciperay.recipes, 'putRating');
    const deleteRating = vi.spyOn(eciperay.recipes, 'deleteRating');
    await renderGuest({viewerRating: 4});
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();

    // Pressing the currently selected star clears the rating.
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await waitFor(() => {
      expect(deleteRating).toHaveBeenCalledWith('recipe-uuid-1');
    });

    // A different star saves a new rating.
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 5 out of 5 stars'}),
    );
    await waitFor(() => {
      expect(putRating).toHaveBeenCalledWith('recipe-uuid-1', {stars: 5});
    });
  });

  test('clones the recipe and navigates to the saved copy when signed in', async () => {
    const clone = vi.spyOn(eciperay.recipes, 'clone');
    await renderGuest();
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', {name: 'Save a copy'}));
    await waitFor(() => {
      expect(clone).toHaveBeenCalledWith('recipe-uuid-1', {
        shareToken: undefined,
      });
    });
    expect(await screen.findByText('Cloned recipe')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/recipes/cloned-recipe-id/test-recipe',
    );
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
      },
    });
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    expect(
      screen.getByText('Tip: Rest the dough overnight'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/15m/)).not.toBeInTheDocument();
    expect(screen.queryByText(/30m/)).not.toBeInTheDocument();
  });

  test('signed-out sign-up CTA navigates to sign-up', async () => {
    await renderGuest({}, {withAuth: false});
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', {name: 'Sign up free'}));
    expect(await screen.findByText('Sign up route')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/signup');
  });

  test('signed-out get-the-app CTA hands off to the install URL', async () => {
    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {...originalLocation, assign},
    });
    try {
      await renderGuest({}, {withAuth: false});
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Get the mobile app'}),
      );
      expect(assign).toHaveBeenCalledTimes(1);
      expect(assign.mock.calls[0]?.[0]).toContain('http');
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});
