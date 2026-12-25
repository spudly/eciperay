import {fireEvent, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {delay, http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';

import {
  makeRecipeDetail,
  makeRecipeVersionDetail,
} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {CookingModeHost} from './CookingModeHost.js';

describe('CookingModeHost', () => {
  test('navigates steps with buttons and keyboard', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook'},
    );
    await waitFor(() => {
      expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByText('Next →'));
    expect(screen.getByText('Bake at 350°F')).toBeInTheDocument();
    await userEvent.click(screen.getByText('← Back'));
    expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(screen.getByText('Bake at 350°F')).toBeInTheDocument();
    fireEvent.keyDown(window, {key: 'ArrowLeft'});
    expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
    fireEvent.keyDown(window, {key: 'ArrowDown'});
    expect(screen.getByText('Bake at 350°F')).toBeInTheDocument();
    fireEvent.keyDown(window, {key: 'ArrowUp'});
    fireEvent.keyDown(window, {key: 'Escape'});
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
  });

  test('renders no cooking controls or cook log form before the recipe loads', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', async () => {
        await delay(500);
        return HttpResponse.json({
          ...makeRecipeDetail(),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        });
      }),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook'},
    );
    // Regression (#247): with no ?versionId= param, versionId is empty until
    // the recipe resolves — the Done path and the cook log form must not be
    // reachable in that window, or a submit posts to an empty-version URL.
    expect(screen.queryByText('Done')).not.toBeInTheDocument();
    expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    // The 500ms MSW delay above consumes half of waitFor's default 1s
    // timeout before the recipe can render at all; under full-suite load
    // the remaining budget is too small and this flaked on master (#1365).
    // The product flow is correct — give the post-load render the same
    // explicit timeout other delayed tests in this package use.
    await waitFor(
      () => {
        expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
      },
      {timeout: 5000},
    );
    expect(screen.getByText('Done')).toBeInTheDocument();
  });

  test('renders ingredients headings from the en-XA Lingui catalog (#465)', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook', locale: 'en-XA'},
    );
    await waitFor(() => {
      expect(screen.getByText('Ingredients (4 servings)~')).toBeInTheDocument();
    });
  });

  test('renders scaled ingredients heading from the en-XA Lingui catalog (#465)', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook?servings=8', locale: 'en-XA'},
    );
    await waitFor(() => {
      expect(
        screen.getByText('Ingredients (scaled to 8 servings)~'),
      ).toBeInTheDocument();
    });
  });

  test('shows only the active step’s ingredients when steps carry references (#643)', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () =>
        HttpResponse.json({
          ...makeRecipeDetail({
            instructions: [
              {
                id: 'ins-1',
                recipeVersionId: 'version-uuid-1',
                stepNumber: 1,
                kind: 'step',
                title: null,
                body: 'Mix dry ingredients',
                estimatedDurationMin: null,
                ingredientReferences: ['i-1'],
              },
              {
                id: 'ins-2',
                recipeVersionId: 'version-uuid-1',
                stepNumber: 2,
                kind: 'step',
                title: null,
                body: 'Bake at 350°F',
                estimatedDurationMin: null,
                ingredientReferences: ['i-2'],
              },
            ],
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        }),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook'},
    );
    await waitFor(() => {
      expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
    });
    expect(screen.getByText('For this step')).toBeInTheDocument();
    expect(screen.getByText('2 cups Flour')).toBeInTheDocument();
    expect(screen.queryByText('Salt')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Next →'));
    expect(screen.getByText('Bake at 350°F')).toBeInTheDocument();
    expect(screen.getByText('Salt')).toBeInTheDocument();
    expect(screen.queryByText('2 cups Flour')).not.toBeInTheDocument();
  });

  test('banners the section heading on its steps and never stops on the heading (#896)', async () => {
    const base = makeRecipeDetail();
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () =>
        HttpResponse.json({
          ...base,
          instructions: [
            {
              id: 'ins-h',
              recipeVersionId: 'version-uuid-1',
              stepNumber: 1,
              kind: 'heading',
              title: null,
              body: 'For the crust',
              estimatedDurationMin: null,
              ingredientReferences: [],
            },
            {...base.instructions[0]!, stepNumber: 2},
            {...base.instructions[1]!, stepNumber: 3},
          ],
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        }),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook'},
    );
    await waitFor(() => {
      expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
    });
    expect(screen.getByText('For the crust')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Next →'));
    expect(screen.getByText('Bake at 350°F')).toBeInTheDocument();
    expect(screen.getByText('For the crust')).toBeInTheDocument();
    // Two step rows only: keyboard Next at the last step stays put.
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(screen.getByText('Bake at 350°F')).toBeInTheDocument();
  });

  test('gathers unreferenced ingredients under Mise en place on the first step (#643)', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () =>
        HttpResponse.json({
          ...makeRecipeDetail({
            instructions: [
              {
                id: 'ins-1',
                recipeVersionId: 'version-uuid-1',
                stepNumber: 1,
                kind: 'step',
                title: null,
                body: 'Mix dry ingredients',
                estimatedDurationMin: null,
                ingredientReferences: ['i-1'],
              },
              {
                id: 'ins-2',
                recipeVersionId: 'version-uuid-1',
                stepNumber: 2,
                kind: 'step',
                title: null,
                body: 'Bake at 350°F',
                estimatedDurationMin: null,
                ingredientReferences: [],
              },
            ],
          }),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        }),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook'},
    );
    await waitFor(() => {
      expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
    });
    // Salt is referenced by no step: it gathers on step 1 alongside
    // step 1's own Flour, and step 2 (no references) shows no panel.
    expect(screen.getByText('Mise en place')).toBeInTheDocument();
    expect(screen.getByText('2 cups Flour')).toBeInTheDocument();
    expect(screen.getByText('Salt')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Next →'));
    expect(screen.getByText('Bake at 350°F')).toBeInTheDocument();
    expect(screen.queryByText('Salt')).not.toBeInTheDocument();
    expect(screen.queryByText('2 cups Flour')).not.toBeInTheDocument();
  });

  test('shows scaled ingredients when servings are provided', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook?servings=8'},
    );
    await waitFor(() => {
      expect(screen.getByText('4 cups Flour')).toBeInTheDocument();
      expect(screen.getByText(/scaled to 8 servings/)).toBeInTheDocument();
    });
  });

  test('loads an alternate version from the query string', async () => {
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        () =>
          HttpResponse.json(
            makeRecipeVersionDetail({
              id: 'version-uuid-2',
              title: 'Alternate version',
              instructions: [
                {
                  id: 'ins-alt',
                  recipeVersionId: 'version-uuid-2',
                  stepNumber: 1,
                  kind: 'step',
                  title: null,
                  body: 'Alternate step',
                  estimatedDurationMin: null,
                  ingredientReferences: [],
                },
              ],
            }),
          ),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook?versionId=version-uuid-2'},
    );
    await waitFor(() => {
      expect(screen.getByText('Alternate step')).toBeInTheDocument();
    });
  });

  test('done button shows cook log form', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook'},
    );
    await waitFor(() => {
      expect(screen.getByText('Done')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByText('Done'));
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
    fireEvent.keyDown(window, {key: 'ArrowRight'});
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Skip'));
  });

  test('saves cook log and navigates back', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
        <Route
          path="/recipes/:recipeId"
          element={<div>Recipe detail</div>}
        />
      </Routes>,
      {
        routerProps: {
          initialEntries: [
            '/recipes/recipe-uuid-1',
            '/recipes/recipe-uuid-1/cook',
          ],
          initialIndex: 1,
        },
      },
    );
    await waitFor(() => {
      expect(screen.getByText('Done')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByText('Done'));
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 5 out of 5 stars'}),
    );
    await userEvent.click(screen.getByText('Save'));
    await waitFor(() => {
      expect(screen.getByText('Recipe detail')).toBeInTheDocument();
    });
  });

  test('a failed recipe fetch shows the error view, and Try again recovers (#1229 tranche 3)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let fetches = 0;
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () => {
        fetches += 1;
        if (fetches === 1) {
          return HttpResponse.json({error: 'Server error'}, {status: 500});
        }
        return HttpResponse.json({
          ...makeRecipeDetail(),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        });
      }),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook'},
    );
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText('Try again'));
    // The boundary retry's remount + suspense wake + full page
    // render can exceed the default 1s waitFor budget under CI
    // runner load — 5s budget, as in the session-change test in
    // RecipeDetailPageAuthFallback.test.tsx.
    await waitFor(
      () => {
        expect(screen.getByText('Mix dry ingredients')).toBeInTheDocument();
      },
      {timeout: 5000},
    );
    expect(fetches).toBe(2);
    consoleError.mockRestore();
  });

  test('a failed version fetch shows the error view, and Try again recovers (#1229 tranche 3)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let fetches = 0;
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId',
        () => {
          fetches += 1;
          if (fetches === 1) {
            return HttpResponse.json({error: 'Server error'}, {status: 500});
          }
          return HttpResponse.json(
            makeRecipeVersionDetail({
              id: 'version-uuid-2',
              title: 'Alternate version',
              instructions: [
                {
                  id: 'ins-alt',
                  recipeVersionId: 'version-uuid-2',
                  stepNumber: 1,
                  kind: 'step',
                  title: null,
                  body: 'Alternate step',
                  estimatedDurationMin: null,
                  ingredientReferences: [],
                },
              ],
            }),
          );
        },
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes/:recipeId/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/recipes/recipe-uuid-1/cook?versionId=version-uuid-2'},
    );
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText('Try again'));
    // 5s budget for the retry wake, as in the recipe-fetch test above.
    await waitFor(
      () => {
        expect(screen.getByText('Alternate step')).toBeInTheDocument();
      },
      {timeout: 5000},
    );
    expect(fetches).toBe(2);
    consoleError.mockRestore();
  });

  test('renders only the loading skeleton when the route has no recipe id (#1229 tranche 3)', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/cook"
          element={<CookingModeHost />}
        />
      </Routes>,
      {route: '/cook'},
    );
    // Nothing can load without a recipe id: the view stays on the
    // loading skeleton (the old disabled query's state), so no
    // cooking controls are reachable.
    expect(screen.queryByText('Done')).not.toBeInTheDocument();
    expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
  });
});
