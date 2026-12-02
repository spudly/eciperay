import {queryKeys} from '@eciperay/client';
import {act, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';

import {MEAL_ID, PLAN_ID} from '../test/fixtures/meal.js';
import {server} from '../test/msw/server.js';
import {makeQueryClient, renderWithProviders} from '../test/testUtils.js';

import {MealPlanDetailPage} from './MealPlanDetailPage.js';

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
  });

  test('shows a not-found state when a refetch 404s over a cached plan', async () => {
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
    // Month cells show entry titles only (#954): the fixture's
    // entries fall back to the plan's first day (2026-01-01) and
    // render as titles in that day's cell — the full entry rows
    // (links, subtitles) live in the day view, entered below.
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
    // servings numbers (#363).
    expect(
      screen.getByRole('link', {name: /Meal · Sunday Dinner/}),
    ).toHaveAttribute('href', `/meals/${MEAL_ID}`);
    expect(
      screen.getByText('Qty 1 · Servings to cook: 4 · Servings to eat: 2'),
    ).toBeInTheDocument();
    // The meal entry's subtitle counts recipes only (#498): the
    // fixture meal has 2 members (1 recipe + 1 direct ingredient) and
    // must read "1 recipe" (singular), not "2 recipes".
    expect(screen.getByText(/Qty 1 · 1 recipe(?!s)/)).toBeInTheDocument();
    // Inline editing (#646) also renders the meal entry's members,
    // so the recipe appears as two links with this name (the meal
    // member row and the standalone recipe entry) — both navigate
    // to the same recipe; assert that target is among them.
    const recipeLinks = screen.getAllByRole('link', {
      name: /Recipe · Test Recipe/,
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
