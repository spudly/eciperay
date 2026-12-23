import {queryKeys} from '@eciperay/client';
import {onlineManager} from '@tanstack/react-query';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';
import {vi} from 'vitest';

import {MEAL_ID} from '../test/fixtures/meal.js';
import {server} from '../test/msw/server.js';
import {makeQueryClient, renderWithProviders} from '../test/testUtils.js';

import {MealDetailPage} from './MealDetailPage.js';

describe('MealDetailPage', () => {
  test('renders meal detail', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });
    expect(screen.getByText('Cook meal')).toBeInTheDocument();
  });

  test('links from meal actions', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });
    // The actions and member rows navigate, so they cross to the DS
    // page as hrefs and render as real links (#248).
    expect(screen.getByRole('link', {name: 'Edit'})).toHaveAttribute(
      'href',
      `/meals/${MEAL_ID}/edit`,
    );
    expect(screen.getByRole('link', {name: 'Cook meal'})).toHaveAttribute(
      'href',
      `/meals/${MEAL_ID}/cook`,
    );
    expect(screen.getByRole('link', {name: /Test Recipe/})).toHaveAttribute(
      'href',
      '/recipes/recipe-uuid-1/test-recipe',
    );
  });

  test('shows all five condensed values on a populated member line (#361)', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () =>
        HttpResponse.json({
          id: MEAL_ID,
          userId: 'user-uuid-1',
          title: 'Sunday Dinner',
          notes: null,
          memberCount: 1,
          recipeCount: 1,
          nutrition: null,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          members: [
            {
              recipeId: 'recipe-uuid-1',
              sortOrder: 0,
              servingsToCook: 4,
              servingsToEat: 4,
              title: 'Test Recipe',
              imageUrl: null,
              recipeServings: 4,
              accessLost: false,
              satietyScore: 50,
              nutritionStatus: 'ready',
              calories: 100.4,
              proteinG: 10,
              carbsG: 25.6,
              fatG: 5,
            },
          ],
        }),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`},
    );
    await waitFor(() => {
      expect(
        screen.getByText(
          'Servings to cook: 4 · Servings to eat: 4 · 100 cal · 10g protein · 26g carbs · 5g fat · satiety 50',
        ),
      ).toBeInTheDocument();
    });
  });

  test('renders direct ingredients in their own section (#362)', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () =>
        HttpResponse.json({
          id: MEAL_ID,
          userId: 'user-uuid-1',
          title: 'Sunday Dinner',
          notes: null,
          // Direct-ingredient-only meal: no recipe members, so the
          // server returns memberCount 1 (the ingredient) and
          // recipeCount 0 — a response loadMealDetail can produce.
          memberCount: 1,
          recipeCount: 0,
          nutrition: null,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          members: [],
          ingredients: [
            {
              name: 'Rice',
              quantity: 2,
              unit: 'cups',
              sortOrder: 0,
              servingsToCook: 4,
              servingsToEat: 2,
              fiberG: null,
              sugarG: null,
              sodiumMg: null,
              preparedWeightG: null,
              satietyScore: null,
              nutritionStatus: 'ready',
              calories: 100,
              proteinG: 3,
              carbsG: 20,
              fatG: 1,
            },
          ],
        }),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('Rice')).toBeInTheDocument();
    });
    expect(screen.getByText('Ingredients')).toBeInTheDocument();
    // Stored nutrition is per serving: the row shows the entry's total
    // eaten contribution (2 servings to eat × 100 cal / 3g protein /
    // 20g carbs / 1g fat) — with cook 4 / eat 2, a row that scaled by
    // servings-to-cook instead would show double these values (#363).
    expect(
      screen.getByText(
        '2 cups · Servings to cook: 4 · Servings to eat: 2 · 200 cal · 6g protein · 40g carbs · 2g fat',
      ),
    ).toBeInTheDocument();
    // A direct ingredient has no destination: its row is not a link.
    expect(screen.queryByRole('link', {name: /Rice/})).not.toBeInTheDocument();
  });

  test('shows a not-found state for a nonexistent meal id', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    server.use(
      http.get('http://localhost:8080/api/meals/not-a-uuid', () =>
        // Mirrors the real route since #348: a malformed meal id
        // answers 404 with {error: 'Meal not found'}.
        HttpResponse.json({error: 'Meal not found'}, {status: 404}),
      ),
    );

    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: '/meals/not-a-uuid'},
    );

    // #356: a settled 404 must not leave the page on Loading forever.
    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
    expect(screen.queryByText('Sunday Dinner')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('shows a not-found state for a deleted or unknown meal', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const missingId = '00000000-0000-4000-8000-000000000099';
    server.use(
      http.get(`http://localhost:8080/api/meals/${missingId}`, () =>
        HttpResponse.json({error: 'Meal not found'}, {status: 404}),
      ),
    );

    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${missingId}`},
    );

    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
    consoleError.mockRestore();
  });

  test('shows a not-found state when a refetch 404s over a cached meal', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const queryClient = makeQueryClient();
    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`, queryClient},
    );
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });

    // The meal is deleted elsewhere; the detail refetch now answers
    // 404 while TanStack Query still holds the cached meal data.
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () =>
        HttpResponse.json({error: 'Meal not found'}, {status: 404}),
      ),
    );
    await act(async () => {
      await queryClient.invalidateQueries({queryKey: queryKeys.meal(MEAL_ID)});
    });

    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
    expect(screen.queryByText('Sunday Dinner')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('shows a generic error state when a refetch 500s over a cached meal', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const queryClient = makeQueryClient();
    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`, queryClient},
    );
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });

    // The detail refetch now fails with a 500 while TanStack Query
    // still holds the cached meal data: the settled error wins over
    // the cached meal, mirroring the refetch-404 case above.
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () =>
        HttpResponse.json({error: 'Internal error'}, {status: 500}),
      ),
    );
    await act(async () => {
      await queryClient.invalidateQueries({queryKey: queryKeys.meal(MEAL_ID)});
    });

    await waitFor(() => {
      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });
    expect(screen.queryByText('Sunday Dinner')).not.toBeInTheDocument();
    expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('shows a generic error state when the meal fails to load', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () =>
        HttpResponse.json({error: 'Internal error'}, {status: 500}),
      ),
    );

    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`},
    );

    await waitFor(() => {
      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });
    expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('a failed meal fetch shows the error view, and Try again recovers (#1229 tranche 6)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let fetches = 0;
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () => {
        fetches += 1;
        if (fetches === 1) {
          return HttpResponse.json({error: 'Internal error'}, {status: 500});
        }
        return HttpResponse.json({
          id: MEAL_ID,
          userId: 'user-uuid-1',
          title: 'Sunday Dinner',
          notes: null,
          memberCount: 0,
          recipeCount: 0,
          nutrition: null,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          members: [],
          ingredients: [],
        });
      }),
    );

    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`},
    );

    await waitFor(() => {
      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });
    expect(fetches).toBeGreaterThanOrEqual(2);
    consoleError.mockRestore();
  });

  test('stays on the DS loading state while a meal fetch is paused offline', async () => {
    onlineManager.setOnline(false);
    try {
      const queryClient = makeQueryClient();
      await renderWithProviders(
        <Routes>
          <Route
            path="/meals/:mealId"
            element={<MealDetailPage />}
          />
        </Routes>,
        {route: `/meals/${MEAL_ID}`, queryClient},
      );

      // The uncached query really is paused: still pending, not settled.
      const state = queryClient.getQueryState(queryKeys.meal(MEAL_ID));
      expect(state?.status).toBe('pending');
      expect(state?.fetchStatus).toBe('paused');

      // A paused fetch has isLoading false in TanStack Query v5; the page
      // must stay on the DS loading state (isPending, passed as the
      // page's `loading` prop, #667), not render not-found for a meal
      // that may exist.
      expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
      expect(screen.queryByText('Sunday Dinner')).not.toBeInTheDocument();
      // The DS loading skeleton keeps the page's action row: finding
      // its Cook meal button proves the skeleton rendered.
      await screen.findByText('Cook meal');
    } finally {
      onlineManager.setOnline(true);
    }
  });

  test('shows net carbs on a member line when fiber is known (#613)', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () =>
        HttpResponse.json({
          id: MEAL_ID,
          userId: 'user-uuid-1',
          title: 'Sunday Dinner',
          notes: null,
          memberCount: 1,
          recipeCount: 1,
          nutrition: null,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          members: [
            {
              recipeId: 'recipe-uuid-1',
              sortOrder: 0,
              servingsToCook: 4,
              servingsToEat: 4,
              title: 'Test Recipe',
              imageUrl: null,
              recipeServings: 4,
              accessLost: false,
              satietyScore: 50,
              nutritionStatus: 'ready',
              calories: 100.4,
              proteinG: 10,
              carbsG: 25.6,
              fatG: 5,
              fiberG: 5.6,
            },
          ],
        }),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`},
    );
    await waitFor(() => {
      expect(
        screen.getByText(
          'Servings to cook: 4 · Servings to eat: 4 · 100 cal · 10g protein · 26g carbs · 20g net carbs · 5g fat · satiety 50',
        ),
      ).toBeInTheDocument();
    });
  });

  test('renders a direct ingredient quantity without a unit', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () =>
        HttpResponse.json({
          id: MEAL_ID,
          userId: 'user-uuid-1',
          title: 'Sunday Dinner',
          notes: null,
          memberCount: 1,
          recipeCount: 0,
          nutrition: null,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          members: [],
          ingredients: [
            {
              name: 'Eggs',
              quantity: 3,
              unit: null,
              sortOrder: 0,
              servingsToCook: 2,
              servingsToEat: 2,
              fiberG: null,
              sugarG: null,
              sodiumMg: null,
              preparedWeightG: null,
              satietyScore: null,
              nutritionStatus: 'ready',
              calories: null,
              proteinG: null,
              carbsG: null,
              fatG: null,
            },
            {
              name: 'Salt',
              quantity: null,
              unit: null,
              sortOrder: 1,
              servingsToCook: 1,
              servingsToEat: 1,
              fiberG: null,
              sugarG: null,
              sodiumMg: null,
              preparedWeightG: null,
              satietyScore: null,
              nutritionStatus: null,
              calories: null,
              proteinG: null,
              carbsG: null,
              fatG: null,
            },
          ],
        }),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('Eggs')).toBeInTheDocument();
    });
    // No unit: the quantity stands alone, and an all-null nutrition
    // contributes nothing to the subtitle.
    expect(
      screen.getByText('3 · Servings to cook: 2 · Servings to eat: 2'),
    ).toBeInTheDocument();
    // No quantity at all: the subtitle is the servings label alone.
    expect(
      screen.getByText('Servings to cook: 1 · Servings to eat: 1'),
    ).toBeInTheDocument();
  });

  test('shows a not-found state when the route has no meal id', async () => {
    await renderWithProviders(<MealDetailPage />);
    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
  });

  test('shows a not-found state when the query settles with no meal and no error', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () =>
        HttpResponse.json(null),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meals/:mealId"
          element={<MealDetailPage />}
        />
      </Routes>,
      {route: `/meals/${MEAL_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
  });

  test('renders member copy from the en-XA Lingui catalog (#465)', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meals/${MEAL_ID}`, () =>
        HttpResponse.json({
          id: MEAL_ID,
          userId: 'user-uuid-1',
          title: 'Sunday Dinner',
          notes: null,
          memberCount: 1,
          recipeCount: 1,
          nutrition: null,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          members: [
            {
              recipeId: 'recipe-uuid-1',
              sortOrder: 0,
              servingsToCook: 4,
              servingsToEat: 4,
              title: 'Test Recipe',
              imageUrl: null,
              recipeServings: 4,
              accessLost: false,
              satietyScore: 50,
              nutritionStatus: 'ready',
              calories: 100.4,
              proteinG: 10,
              carbsG: 25.6,
              fatG: 5,
            },
          ],
        }),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route path="/meals/:mealId" element={<MealDetailPage />} />
      </Routes>,
      {route: `/meals/${MEAL_ID}`, locale: 'en-XA'},
    );
    await waitFor(() => {
      expect(
        screen.getByText(
          'Servings to cook: 4 · Servings to eat: 4~ · 100 cal~ · 10g protein~ · 26g carbs~ · 5g fat~ · satiety 50~',
        ),
      ).toBeInTheDocument();
    });
  });
});
