import {
  mealPlanDayDropId,
  mealPlanEntryDragId,
  queryKeys,
} from '@eciperay/client';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';
import {vi} from 'vitest';

import {
  makeMealPlanDetail,
  makeMealSummary,
  MEAL_ID,
  PLAN_ID,
} from '../test/fixtures/meal.js';
import {server} from '../test/msw/server.js';
import {makeQueryClient, renderWithProviders} from '../test/testUtils.js';

import {MealPlanDetailPage} from './MealPlanDetailPage.js';

// The page's drag handlers are wired through DndContext props.
// jsdom has no layout, so dnd-kit's collision detection never
// changes the `over` target mid-drag (no onDragOver fires in a
// real simulated drag); capture the props through a pass-through
// DndContext so tests can invoke the handlers directly, exactly
// as dnd-kit would. Everything else from the module is the real
// implementation, so drag handles and drop targets behave as
// usual in every test in this file.
type CapturedDndProps = {
  onDragStart?: (event: {active: {id: string}}) => void;
  onDragOver?: (event: {over: {id: string} | null}) => void;
  onDragEnd?: (event: {
    active: {id: string};
    over: {id: string} | null;
  }) => void;
  onDragCancel?: () => void;
};
const capturedDndProps: {current: CapturedDndProps | null} = {current: null};

vi.mock('@dnd-kit/core', async importOriginal => {
  const actual = await importOriginal<typeof import('@dnd-kit/core')>();
  const React = await import('react');
  return {
    ...actual,
    DndContext: (props: Record<string, unknown>) => {
      capturedDndProps.current = props as CapturedDndProps;
      return React.createElement(
        actual.DndContext,
        props,
        props['children'] as React.ReactNode,
      );
    },
  };
});

describe('MealPlanDetailPage', () => {
  beforeEach(() => {
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json({
          id: PLAN_ID,
          userId: 'user-uuid-1',
          title: 'This week',
          notes: null,
          startsOn: '2026-01-01',
          endsOn: '2026-01-07',
          entryCount: 2,
          nutrition: {
            calories: 500,
            proteinG: 30,
            carbsG: 40,
            fatG: 10,
            fiberG: 5,
            sugarG: 8,
            sodiumMg: 900,
            preparedWeightG: 800,
            satietyScore: 50,
            status: 'ready',
            // A dated plan with a per-day figure and goal progress, so
            // the caller-level caption regression below exercises the
            // real MealPlanDetailView -> NutritionGoalProgressView
            // wiring (CodeRabbit on #272).
            perDay: {
              calories: 71,
              proteinG: 4,
              carbsG: 6,
              fatG: 1,
              fiberG: 1,
              sugarG: 1,
              sodiumMg: 129,
              preparedWeightG: 114,
              satietyScore: 7,
              status: 'ready',
            },
          },
          goalProgress: {
            calories: {
              min: 1800,
              max: 2200,
              actual: 71,
              delta: -1729,
              band: 'under',
            },
            proteinG: null,
            carbsG: null,
            fatG: null,
            satietyScore: null,
          },
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          entries: [
            {
              type: 'meal',
              id: 'entry-meal',
              mealId: MEAL_ID,
              sortOrder: 0,
              quantity: 1,
              day: null,
              title: 'Sunday Dinner',
              // 1 recipe + 1 direct ingredient (#498): the subtitle
              // must count recipes only, not every member.
              memberCount: 2,
              recipeCount: 1,
              nutrition: null,
            },
            {
              type: 'recipe',
              id: 'entry-recipe',
              recipeId: 'recipe-uuid-1',
              sortOrder: 1,
              quantity: 1,
              day: null,
              servingsToCook: 4,
              servingsToEat: 2,
              title: 'Test Recipe',
              imageUrl: null,
              recipeServings: 4,
              accessLost: false,
              nutrition: null,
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
  });

  test('shows a not-found state for a deleted or unknown plan', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const missingId = '00000000-0000-4000-8000-000000000099';
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${missingId}`, () =>
        // Mirrors the real route: 404 with {error: 'Meal plan not found'}.
        HttpResponse.json({error: 'Meal plan not found'}, {status: 404}),
      ),
    );

    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${missingId}`},
    );

    // #260: a settled 404 must not leave the page on the loading skeleton.
    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
    consoleError.mockRestore();
  });

  test('shows a not-found state when a refetch 404s over a cached plan', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const queryClient = makeQueryClient();
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`, queryClient},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });

    // The plan is deleted elsewhere; the detail refetch now answers 404
    // while TanStack Query still holds the cached plan data.
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json({error: 'Meal plan not found'}, {status: 404}),
      ),
    );
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.mealPlan(PLAN_ID),
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
    expect(screen.queryByText('This week')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('renders meal plan detail and links', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    // Caller-level regression (#272): the goal rows must carry the
    // per-day qualifier through MealPlanDetailPage, proving the host
    // derives it from the plan's perDay figure — the DS page has no
    // caption slot, so the qualifier rides on the row labels (the app's
    // composition); the page-level test supplies the labels directly
    // and cannot catch the wiring breaking.
    expect(screen.getByText('Calories (per-day avg)')).toBeInTheDocument();
    expect(
      screen.getByText('71 / 1,800–2,200 · Below goal'),
    ).toBeInTheDocument();
    // Navigation crosses to the DS page as hrefs (#248): the actions
    // and entry rows render as real links.
    expect(screen.getByRole('link', {name: 'Edit'})).toHaveAttribute(
      'href',
      `/meal-plans/${PLAN_ID}/edit`,
    );
    expect(screen.getByRole('link', {name: 'Shopping list'})).toHaveAttribute(
      'href',
      `/meal-plans/${PLAN_ID}/shopping-list`,
    );
    // Month cells render real entries (#954, #962 — DS #1121):
    // the fixture's entries fall back to the plan's first day
    // (2026-01-01) and render as bordered entries in that day's
    // cell — the full entry rows (links, subtitles) live in the
    // day view, entered below.
    expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    // The weekly band renders the eaten totals + daily averages for this
    // seven-day plan (500 total / 71 per day in the fixture).
    // Week view (#539 / DS #660): the undated entries fall back to the
    // plan's first day (2026-01-01, a Thursday) and the range's days
    // render as columns.
    expect(screen.getAllByText('Thursday').length).toBeGreaterThan(0);
    expect(screen.getByText('2026-01-01')).toBeInTheDocument();
    // Month grid (DS #954, @spudly/ui 16 — #646 tranche 3): the
    // fixture plan is dated, so the host supplies `monthView` for
    // its anchor month and the DS page renders the month grid
    // instead of the week grid — the month label, the Previous /
    // Next month buttons (host-owned navigation through
    // `onMonthChange`), and week rows of day cells whose weekday
    // headings repeat across the month's weeks.
    expect(screen.getByText('January 2026')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Previous month'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Next month'}),
    ).toBeInTheDocument();
    for (const weekday of [
      'Friday',
      'Saturday',
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
    ]) {
      expect(screen.getAllByText(weekday).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('2026-01-07')).toBeInTheDocument();
    expect(screen.getByText('Calories · Weekly total')).toBeInTheDocument();
    expect(screen.getByText('500 cal')).toBeInTheDocument();
    expect(screen.getByText('Calories · Daily average')).toBeInTheDocument();
    expect(screen.getByText('71 cal')).toBeInTheDocument();
    // Day selection in the month grid routes through
    // `onFocusedDayChange` into the day view (#954): the grid's
    // first Thursday cell is 2026-01-01 (the grid starts Sunday
    // 2025-12-28), the day both fixture entries fall back to.
    const viewDayButtons = screen.getAllByRole('button', {
      name: 'View Thursday on its own',
    });
    await userEvent.click(viewDayButtons[0]!);
    // The day view renders the day's full entry rows: the meal
    // entry is a real link (#248) and the recipe entry shows both
    // servings numbers (#363). @spudly/ui 17.2 (DS #1125/#1133):
    // entry links carry the plain title (no kind prefix), the Qty /
    // recipe-count / servings segments drop out of the subtitle, and
    // servings render as the pill naming both numbers.
    expect(
      screen.getByRole('link', {name: 'Sunday Dinner'}),
    ).toHaveAttribute('href', `/meals/${MEAL_ID}`);
    expect(
      screen.getAllByRole('button', {
        name: 'Servings for Test Recipe, currently 4 to cook and 2 to eat',
      }).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('4 cook · 2 eat').length).toBeGreaterThan(0);
    // The dropped segments render nowhere as a subtitle line.
    expect(screen.queryByText(/Qty 1 · 1 recipe(?!s)/)).not.toBeInTheDocument();
    // Inline editing (#646) also renders the meal entry's members,
    // so the recipe appears as two links with this name (the meal
    // member row and the standalone recipe entry) — both navigate
    // to the same recipe; assert that target is among them.
    const recipeLinks = screen.getAllByRole('link', {
      name: 'Test Recipe',
    });
    expect(
      recipeLinks.some(
        link =>
          link.getAttribute('href') === '/recipes/recipe-uuid-1/test-recipe',
      ),
    ).toBe(true);
    expect(
      screen.getByRole('link', {name: 'Set nutrition goals'}),
    ).toHaveAttribute('href', '/profile');
  });

  test('labels goal rows as plan totals for an undated plan', async () => {
    // Undated plan: no per-day figure, so the host's qualifier must
    // read "(plan total)" — the undated half of the #272 wiring the
    // dated test above cannot catch.
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json({
          id: PLAN_ID,
          userId: 'user-uuid-1',
          title: 'Someday',
          notes: null,
          startsOn: null,
          endsOn: null,
          entryCount: 0,
          nutrition: {
            calories: 500,
            proteinG: 30,
            carbsG: 40,
            fatG: 10,
            fiberG: 5,
            sugarG: 8,
            sodiumMg: 900,
            preparedWeightG: 800,
            satietyScore: 50,
            status: 'ready',
            perDay: null,
          },
          goalProgress: {
            calories: {
              min: 1800,
              max: 2200,
              actual: 500,
              delta: -1300,
              band: 'under',
            },
            proteinG: null,
            carbsG: null,
            fatG: null,
            satietyScore: null,
          },
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          entries: [],
        }),
      ),
    );

    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );

    await waitFor(() => {
      expect(screen.getByText('Someday')).toBeInTheDocument();
    });
    expect(screen.getByText('Calories (plan total)')).toBeInTheDocument();
    expect(
      screen.getByText('500 / 1,800–2,200 · Below goal'),
    ).toBeInTheDocument();
  });

  test('renders over and on-track goal rows with max-only and unbounded ranges', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(
          makeMealPlanDetail({
            startsOn: null,
            endsOn: null,
            nutrition: {
              calories: 2500,
              proteinG: 50,
              carbsG: 40,
              fatG: 10,
              fiberG: 5,
              sugarG: 8,
              sodiumMg: 900,
              preparedWeightG: 800,
              satietyScore: 42,
              status: 'ready',
              perDay: null,
            },
            goalProgress: {
              calories: {
                min: 1800,
                max: 2200,
                actual: 2500,
                delta: 300,
                band: 'over',
              },
              proteinG: {
                min: null,
                max: 100,
                actual: 50,
                delta: -50,
                band: 'onTrack',
              },
              carbsG: null,
              fatG: null,
              satietyScore: {
                min: null,
                max: null,
                actual: 42,
                delta: 0,
                band: 'onTrack',
              },
            },
          }),
        ),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    expect(
      screen.getByText('2,500 / 1,800–2,200 · Above goal'),
    ).toBeInTheDocument();
    expect(screen.getByText('Protein (plan total)')).toBeInTheDocument();
    expect(screen.getByText('50 / up to 100 · On track')).toBeInTheDocument();
    expect(
      screen.getByText('Satiety (plan-wide score)'),
    ).toBeInTheDocument();
    // An unbounded field has an empty range label: the value reads
    // "42 /  · On track" (the range slot is blank).
    expect(
      screen.getByText(content => content.startsWith('42 /')),
    ).toBeInTheDocument();
  });

  test('renders a protein goal row when calorie progress is absent', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(
          makeMealPlanDetail({
            startsOn: null,
            endsOn: null,
            nutrition: {
              calories: 500,
              proteinG: 120,
              carbsG: 40,
              fatG: 10,
              fiberG: 5,
              sugarG: 8,
              sodiumMg: 900,
              preparedWeightG: 800,
              satietyScore: 50,
              status: 'ready',
              perDay: null,
            },
            goalProgress: {
              calories: null,
              proteinG: {
                min: 100,
                max: null,
                actual: 120,
                delta: 20,
                band: 'over',
              },
              carbsG: null,
              fatG: null,
              satietyScore: null,
            },
          }),
        ),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    expect(screen.getByText('Protein (plan total)')).toBeInTheDocument();
    expect(
      screen.getByText('120 / at least 100 · Above goal'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Calories \(/)).not.toBeInTheDocument();
  });

  test('shows the set-goals hint when nutrition is unavailable and there is no goal progress', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(
          makeMealPlanDetail({
            nutrition: {
              calories: 0,
              proteinG: 0,
              carbsG: 0,
              fatG: 0,
              fiberG: 0,
              sugarG: 0,
              sodiumMg: 0,
              preparedWeightG: 0,
              satietyScore: 0,
              status: 'unavailable',
              perDay: null,
            },
            goalProgress: null,
          }),
        ),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    // goalsSectionVisibility "shown": with unavailable nutrition and
    // no progress the goals section still renders its hint card.
    expect(
      screen.getByRole('link', {name: 'Set nutrition goals'}),
    ).toHaveAttribute('href', '/profile');
  });

  test('renders goal rows when nutrition is unavailable but progress exists', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(
          makeMealPlanDetail({
            nutrition: {
              calories: 0,
              proteinG: 0,
              carbsG: 0,
              fatG: 0,
              fiberG: 0,
              sugarG: 0,
              sodiumMg: 0,
              preparedWeightG: 0,
              satietyScore: 0,
              status: 'unavailable',
              perDay: null,
            },
            goalProgress: {
              calories: {
                min: 1800,
                max: 2200,
                actual: 71,
                delta: -1729,
                band: 'under',
              },
              proteinG: null,
              carbsG: null,
              fatG: null,
              satietyScore: null,
            },
          }),
        ),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    expect(
      screen.getByText('71 / 1,800–2,200 · Below goal'),
    ).toBeInTheDocument();
  });

  test('renders a plan with no nutrition, no goals, and no entries', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(makeMealPlanDetail()),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    expect(screen.getByText('2026-01-01 – 2026-01-07')).toBeInTheDocument();
  });

  test('shows a generic error state when the plan fails to load', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json({error: 'Internal error'}, {status: 500}),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });
    expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('a failed plan fetch shows the error view, and Try again recovers (#1229 tranche 7)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let fetches = 0;
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () => {
        fetches += 1;
        if (fetches === 1) {
          return HttpResponse.json({error: 'Internal error'}, {status: 500});
        }
        return HttpResponse.json(makeMealPlanDetail());
      }),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    expect(fetches).toBeGreaterThanOrEqual(2);
    consoleError.mockRestore();
  });

  test('shows a not-found state when the query settles with no plan and no error', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(null),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
  });

  test('renders entry nutrition suffixes in the day view', async () => {
    const entryNutrition = {
      calories: 200,
      proteinG: 20,
      carbsG: 30,
      fatG: 10,
      fiberG: 5,
      sugarG: 8,
      sodiumMg: 900,
      preparedWeightG: 800,
      satietyScore: 60,
      status: 'ready' as const,
      perDay: null,
    };
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(
          makeMealPlanDetail({
            entries: [
              {
                type: 'meal',
                id: 'entry-meal',
                mealId: MEAL_ID,
                sortOrder: 0,
                quantity: 1,
                day: null,
                title: 'Sunday Dinner',
                memberCount: 2,
                recipeCount: 2,
                nutrition: entryNutrition,
              },
              {
                type: 'recipe',
                id: 'entry-recipe',
                recipeId: 'recipe-uuid-1',
                sortOrder: 1,
                quantity: 1,
                day: null,
                servingsToCook: 4,
                servingsToEat: 2,
                title: 'Test Recipe',
                imageUrl: null,
                recipeServings: 4,
                accessLost: false,
                nutrition: entryNutrition,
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
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    const viewDayButtons = screen.getAllByRole('button', {
      name: 'View Thursday on its own',
    });
    await userEvent.click(viewDayButtons[0]!);
    const suffix =
      '200 cal · 20g protein · 30g carbs · 25g net carbs · 10g fat · satiety 60';
    // @spudly/ui 17.2 (DS #1125/#1133): Qty / recipe-count / servings
    // segments drop out of the entry subtitles, leaving the nutrition
    // suffix as the subtitle line for both entries (the meal's and
    // the recipe's, which share this fixture's nutrition).
    expect(screen.getAllByText(suffix).length).toBe(2);
    expect(
      screen.getAllByRole('button', {
        name: 'Servings for Test Recipe, currently 4 to cook and 2 to eat',
      }).length,
    ).toBeGreaterThan(0);
  });

  test('navigates months through the DS month buttons', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('January 2026')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Next month'}),
    );
    await waitFor(() => {
      expect(screen.getByText('February 2026')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Previous month'}),
    );
    await waitFor(() => {
      expect(screen.getByText('January 2026')).toBeInTheDocument();
    });
  });

  test('anchors month navigation on the first dated entry for an undated plan', async () => {
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(
          makeMealPlanDetail({
            startsOn: null,
            endsOn: null,
            entries: [
              {
                type: 'recipe',
                id: 'entry-recipe',
                recipeId: 'recipe-uuid-1',
                sortOrder: 0,
                quantity: 1,
                day: '2026-03-05',
                servingsToCook: 4,
                servingsToEat: 2,
                title: 'Test Recipe',
                imageUrl: null,
                recipeServings: 4,
                accessLost: false,
                nutrition: null,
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
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('March 2026')).toBeInTheDocument();
    });
    expect(screen.getByText('Test Recipe')).toBeInTheDocument();
  });

  test('opens and cancels the move-to-day picker', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Move an entry to another day'}),
    );
    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: 'Cancel moving'}),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', {
        name: 'Move Sunday Dinner to another day',
      }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Cancel moving'}),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('button', {name: 'Cancel moving'}),
      ).not.toBeInTheDocument();
    });
  });

  test('shows the no-entries message in the move picker for a plan with no entries', async () => {
    // The step-one move picker's empty arm (#811): with no
    // entries to move, movePickerFor supplies the
    // "No entries to move." empty message.
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(makeMealPlanDetail()),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Move an entry to another day'}),
    );
    await waitFor(() => {
      expect(screen.getByText('No entries to move.')).toBeInTheDocument();
    });
  });

  test('shows the no-other-days message for a selected entry in an undated plan', async () => {
    // The move picker's remaining arms (#811): an undated plan
    // (no startsOn, entries with no day) groups into no days, so
    // its move entries carry no day detail in step one, and once
    // an entry is selected step two has no days to offer and
    // supplies the "No other days in this plan." empty message.
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(
          makeMealPlanDetail({
            startsOn: null,
            endsOn: null,
            entries: [
              {
                type: 'meal',
                id: 'entry-meal',
                mealId: MEAL_ID,
                sortOrder: 0,
                quantity: 1,
                day: null,
                title: 'Sunday Dinner',
                memberCount: 2,
                recipeCount: 1,
                nutrition: null,
              },
            ],
          }),
        ),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Move an entry to another day'}),
    );
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Move Sunday Dinner to another day',
      }),
    );
    await waitFor(() => {
      expect(
        screen.getByText('No other days in this plan.'),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('Move “Sunday Dinner” to…')).toBeInTheDocument();
  });

  test('shows the undo snackbar after a move and restores on Undo (#777)', async () => {
    server.use(
      http.put(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(makeMealPlanDetail()),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Move an entry to another day'}),
    );
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Move Sunday Dinner to another day',
      }),
    );
    await userEvent.click(
      screen.getByRole('button', {name: 'Move Sunday Dinner to 2026-01-02'}),
    );
    await waitFor(() => {
      expect(screen.getByText('Moved “Sunday Dinner”')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Undo the last meal plan edit'}),
    );
    await waitFor(() => {
      expect(
        screen.queryByText('Moved “Sunday Dinner”'),
      ).not.toBeInTheDocument();
    });
  }, 30000);

  test('opens and cancels the entry pickers from the day view', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    const viewDayButtons = screen.getAllByRole('button', {
      name: 'View Thursday on its own',
    });
    await userEvent.click(viewDayButtons[0]!);
    // Add a meal to the focused day.
    await userEvent.click(
      screen.getByRole('button', {name: 'Add meal to Thursday'}),
    );
    await waitFor(() => {
      expect(screen.getByText(/Add a meal to/)).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Cancel adding'}),
    );
    await waitFor(() => {
      expect(screen.queryByText(/Add a meal to/)).not.toBeInTheDocument();
    });
    // Add a recipe to the meal entry on the same day.
    await userEvent.click(
      screen.getByRole('button', {name: 'Add recipe to Sunday Dinner'}),
    );
    await waitFor(() => {
      expect(
        screen.getByText('Add a recipe to Sunday Dinner'),
      ).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Cancel adding'}),
    );
    await waitFor(() => {
      expect(
        screen.queryByText('Add a recipe to Sunday Dinner'),
      ).not.toBeInTheDocument();
    });
  });

  test('adds a meal through the entry picker when an option is selected', async () => {
    // The entry picker's option rows come from entryPickerFor's
    // mapping over the hook's pickerOptions (#811): with no meals
    // returned the map never runs, so this test returns two meals,
    // rendering the "Meal · " prefix arm, and selects the second
    // one — the host-option lookup must walk past the first
    // candidate (predicate false) to the matching one (true)
    // before selectPickerOption performs the add and closes.
    const MEAL2_ID = '00000000-0000-4000-8000-000000000011';
    server.use(
      http.get('http://localhost:8080/api/meals', () =>
        HttpResponse.json([
          makeMealSummary(),
          makeMealSummary({id: MEAL2_ID, title: 'Second Dinner'}),
        ]),
      ),
      http.put(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(makeMealPlanDetail()),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    const viewDayButtons = screen.getAllByRole('button', {
      name: 'View Thursday on its own',
    });
    await userEvent.click(viewDayButtons[0]!);
    await userEvent.click(
      screen.getByRole('button', {name: 'Add meal to Thursday'}),
    );
    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: 'Add Second Dinner'}),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('Meal · Second Dinner')).toBeInTheDocument();
    // Options are present, so the picker carries no empty message.
    expect(screen.queryByText('Type to search your meals.')).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Add Second Dinner'}),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('button', {name: 'Cancel adding'}),
      ).not.toBeInTheDocument();
    });
  }, 30000);

  test('adds a recipe through the entry picker when a searched option is selected', async () => {
    // The recipe arm of entryPickerFor (#811): opening the picker
    // for a day composes the "Add a recipe to <day>" title, and a
    // search hit renders the "Recipe · " prefix arm; selecting the
    // hit performs the add through selectPickerOption and closes.
    server.use(
      http.put(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(makeMealPlanDetail()),
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    const viewDayButtons = screen.getAllByRole('button', {
      name: 'View Thursday on its own',
    });
    await userEvent.click(viewDayButtons[0]!);
    await userEvent.click(
      screen.getByRole('button', {name: 'Add recipe to Thursday'}),
    );
    await waitFor(() => {
      expect(screen.getByText(/Add a recipe to/)).toBeInTheDocument();
    });
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'Test',
    );
    await waitFor(
      () => {
        expect(
          screen.getByRole('button', {name: 'Add Test Recipe'}),
        ).toBeInTheDocument();
      },
      {timeout: 3000},
    );
    await userEvent.click(
      screen.getByRole('button', {name: 'Add Test Recipe'}),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('button', {name: 'Cancel adding'}),
      ).not.toBeInTheDocument();
    });
  }, 30000);

  test('shows "No matches found." in the entry picker for a search with no options', async () => {
    // The empty-message arm of entryPickerFor (#811): not
    // searching, no options, and a non-empty search text reads
    // "No matches found." instead of the type-to-search guidance.
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    const viewDayButtons = screen.getAllByRole('button', {
      name: 'View Thursday on its own',
    });
    await userEvent.click(viewDayButtons[0]!);
    await userEvent.click(
      screen.getByRole('button', {name: 'Add meal to Thursday'}),
    );
    await waitFor(() => {
      expect(
        screen.getByText('Type to search your meals.'),
      ).toBeInTheDocument();
    });
    await userEvent.type(
      screen.getByPlaceholderText('Search meals…'),
      'zzz',
    );
    await waitFor(() => {
      expect(screen.getByText('No matches found.')).toBeInTheDocument();
    });
  }, 30000);

  test('routes drag lifecycle events through the page handlers', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    const handlers = capturedDndProps.current;
    expect(typeof handlers?.onDragStart).toBe('function');
    expect(typeof handlers?.onDragOver).toBe('function');
    expect(typeof handlers?.onDragEnd).toBe('function');
    expect(typeof handlers?.onDragCancel).toBe('function');
    // Unresolvable drag ids: the shared drag core answers no
    // outcome, so the handlers only move the host's drag state —
    // over a target, then over nothing, end over a target, end
    // over nothing, and a cancel.
    act(() => {
      handlers?.onDragStart?.({active: {id: 'active-1'}});
    });
    act(() => {
      handlers?.onDragOver?.({over: {id: 'over-1'}});
    });
    act(() => {
      handlers?.onDragOver?.({over: null});
    });
    act(() => {
      handlers?.onDragEnd?.({active: {id: 'active-1'}, over: {id: 'over-1'}});
    });
    act(() => {
      handlers?.onDragStart?.({active: {id: 'active-1'}});
    });
    act(() => {
      handlers?.onDragEnd?.({active: {id: 'active-1'}, over: null});
    });
    act(() => {
      handlers?.onDragStart?.({active: {id: 'active-1'}});
    });
    act(() => {
      handlers?.onDragCancel?.();
    });
    expect(screen.getByText('This week')).toBeInTheDocument();
  });

  test('month view: entries render drag handles in their month cells (#962)', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('January 2026')).toBeInTheDocument();
    });
    // The month grid is the rendered view (no day view has been
    // entered): DS #1121 renders each month-cell entry through
    // the host's renderEntryDragHandle, so both the meal entry
    // and the recipe entry carry their drag activator — with
    // the same accessible names the week/day views use — right
    // in the calendar view.
    expect(
      screen.getByRole('button', {name: 'Drag Sunday Dinner'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Drag Test Recipe'}),
    ).toBeInTheDocument();
  });

  test('month view: dragging an entry onto another day resolves to the move operation (#962)', async () => {
    let putBody: {entries: {mealId?: string; recipeId?: string; day?: string}[]} | null =
      null;
    server.use(
      http.put(
        `http://localhost:8080/api/meal-plans/${PLAN_ID}`,
        async ({request}) => {
          putBody = (await request.json()) as typeof putBody;
          return HttpResponse.json(makeMealPlanDetail());
        },
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('January 2026')).toBeInTheDocument();
    });
    // Still in the month view: the meal entry's handle is the
    // month cell's handle (the day view was never entered).
    expect(
      screen.getByRole('button', {name: 'Drag Sunday Dinner'}),
    ).toBeInTheDocument();
    const handlers = capturedDndProps.current;
    expect(typeof handlers?.onDragEnd).toBe('function');
    // A month-view drag reports the SAME ids a week-view drag
    // does: the entry drag id is the shared client core's
    // encoding of the entry's client key (the fixture entry is
    // undated, so its key carries the empty day suffix), and
    // the drop target is the other day's day drop id.
    const activeId = mealPlanEntryDragId(`meal:${MEAL_ID}@`);
    const overId = mealPlanDayDropId('2026-01-02');
    act(() => {
      handlers?.onDragStart?.({active: {id: activeId}});
    });
    act(() => {
      handlers?.onDragOver?.({over: {id: overId}});
    });
    act(() => {
      handlers?.onDragEnd?.({active: {id: activeId}, over: {id: overId}});
    });
    // The drag resolves through the inline-editing hook's
    // drag-end path into the same moveEntry whole-plan PUT the
    // week view and the "Move to day…" picker perform: the
    // meal entry lands on 2026-01-02 in the saved plan, and
    // the move's undo snackbar appears.
    await waitFor(() => {
      expect(screen.getByText('Moved “Sunday Dinner”')).toBeInTheDocument();
    });
    expect(putBody).not.toBeNull();
    expect(
      putBody!.entries.find(entry => entry.mealId === MEAL_ID)?.day,
    ).toBe('2026-01-02');
  }, 30000);

  test('month view: dragging an entry onto another month entry moves it before that entry (#962)', async () => {
    let putBody: {entries: {mealId?: string; recipeId?: string; day?: string}[]} | null =
      null;
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(
          makeMealPlanDetail({
            entries: [
              {
                type: 'meal',
                id: 'entry-meal',
                mealId: MEAL_ID,
                sortOrder: 0,
                quantity: 1,
                day: '2026-01-01',
                title: 'Sunday Dinner',
                memberCount: 2,
                recipeCount: 1,
                nutrition: null,
              },
              {
                type: 'recipe',
                id: 'entry-recipe',
                recipeId: 'recipe-uuid-1',
                sortOrder: 1,
                quantity: 1,
                day: '2026-01-03',
                servingsToCook: 4,
                servingsToEat: 2,
                title: 'Test Recipe',
                imageUrl: null,
                recipeServings: 4,
                accessLost: false,
                nutrition: null,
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
      ),
      http.put(
        `http://localhost:8080/api/meal-plans/${PLAN_ID}`,
        async ({request}) => {
          putBody = (await request.json()) as typeof putBody;
          return HttpResponse.json(makeMealPlanDetail());
        },
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('January 2026')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', {name: 'Drag Test Recipe'}),
    ).toBeInTheDocument();
    const handlers = capturedDndProps.current;
    // Drop the recipe entry (in the 2026-01-03 month cell) onto
    // the meal entry (in the 2026-01-01 month cell): the entry
    // drop target a month cell registers is the target entry's
    // own drag-id encoding, exactly as in the week view, so
    // the shared drag core resolves it to a moveEntry inserted
    // before the meal entry on its day.
    const activeId = mealPlanEntryDragId('recipe:recipe-uuid-1@2026-01-03');
    const overId = mealPlanEntryDragId(`meal:${MEAL_ID}@2026-01-01`);
    act(() => {
      handlers?.onDragStart?.({active: {id: activeId}});
    });
    act(() => {
      handlers?.onDragOver?.({over: {id: overId}});
    });
    act(() => {
      handlers?.onDragEnd?.({active: {id: activeId}, over: {id: overId}});
    });
    await waitFor(() => {
      expect(screen.getByText('Moved “Test Recipe”')).toBeInTheDocument();
    });
    expect(putBody).not.toBeNull();
    const moved = putBody!.entries.find(
      entry => entry.recipeId === 'recipe-uuid-1',
    );
    expect(moved?.day).toBe('2026-01-01');
    // Inserted before the meal entry it was dropped on.
    expect(putBody!.entries[0]?.recipeId).toBe('recipe-uuid-1');
    expect(putBody!.entries[1]?.mealId).toBe(MEAL_ID);
  }, 30000);

  test('drags an entry with the keyboard sensor', async () => {
    const user = userEvent.setup();
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    const viewDayButtons = screen.getAllByRole('button', {
      name: 'View Thursday on its own',
    });
    await user.click(viewDayButtons[0]!);
    // A drag started and cancelled with Escape leaves the plan alone.
    screen.getByRole('button', {name: 'Drag Sunday Dinner'}).focus();
    await user.keyboard('[Space]');
    await user.keyboard('[Escape]');
    expect(
      screen.getByRole('link', {name: 'Sunday Dinner'}),
    ).toBeInTheDocument();
    // A full keyboard drag: start, move, drop.
    screen.getByRole('button', {name: 'Drag Sunday Dinner'}).focus();
    await user.keyboard('[Space]');
    await user.keyboard('[ArrowDown]');
    await user.keyboard('[Space]');
    expect(screen.getByText('This week')).toBeInTheDocument();
  });

  test('renders goal copy from the en-XA Lingui catalog (#465)', async () => {
    // Lower-only calorie goal on an undated plan (perDay absent): the
    // range qualifier, the band label, and the plan-total qualifier all
    // come from the catalog, so under en-XA they render pseudo-localized.
    server.use(
      http.get(`http://localhost:8080/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json({
          id: PLAN_ID,
          userId: 'user-uuid-1',
          title: 'Someday',
          notes: null,
          startsOn: null,
          endsOn: null,
          entryCount: 0,
          nutrition: {
            calories: 500,
            proteinG: 30,
            carbsG: 40,
            fatG: 10,
            fiberG: 5,
            sugarG: 8,
            sodiumMg: 900,
            preparedWeightG: 800,
            satietyScore: 50,
            status: 'ready',
            perDay: null,
          },
          goalProgress: {
            calories: {
              min: 1800,
              max: null,
              actual: 500,
              delta: -1300,
              band: 'under',
            },
            proteinG: null,
            carbsG: null,
            fatG: null,
            satietyScore: null,
          },
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
          entries: [],
        }),
      ),
    );

    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId"
          element={<MealPlanDetailPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`, locale: 'en-XA'},
    );

    await waitFor(() => {
      expect(screen.getByText('Someday')).toBeInTheDocument();
    });
    expect(screen.getByText('Calories~ (plan total)~')).toBeInTheDocument();
    expect(
      screen.getByText('500 / at least 1,800~ · Below goal~'),
    ).toBeInTheDocument();
  });
});
