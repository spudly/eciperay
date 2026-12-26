import {QueryClient} from '@tanstack/react-query';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';

import {
  makeMealPlanSummary,
  makeMealSummary,
  MEAL_ID,
  PLAN_ID,
} from '../test/fixtures/meal.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {MealsHubPage} from './MealsHubPage.js';

describe('MealsHubPage', () => {
  test('renders meals from API', async () => {
    server.use(
      http.get('http://localhost:8080/api/meals', () =>
        HttpResponse.json([makeMealSummary()]),
      ),
    );
    await renderWithProviders(<MealsHubPage />);
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });
    expect(screen.getByText('New meal')).toBeInTheDocument();
    // The create action navigates, so it crosses to the DS page as an
    // href and renders as a real link (#248).
    expect(screen.getByRole('link', {name: 'New meal'})).toHaveAttribute(
      'href',
      '/meals/new',
    );
  });

  test('labels a mixed-member meal with its recipe count only (#498)', async () => {
    server.use(
      http.get('http://localhost:8080/api/meals', () =>
        // 1 recipe + 1 direct ingredient: memberCount 2, recipeCount 1.
        HttpResponse.json([makeMealSummary({memberCount: 2, recipeCount: 1})]),
      ),
    );
    await renderWithProviders(<MealsHubPage />);
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });
    // The subtitle counts recipes only and uses the singular form; a
    // regression to memberCount would render "2 recipes" here.
    expect(screen.getByText('1 recipe')).toBeInTheDocument();
    expect(screen.queryByText('2 recipes')).not.toBeInTheDocument();
  });

  test('switches tabs and handles actions', async () => {
    server.use(
      http.get('http://localhost:8080/api/meals', () =>
        HttpResponse.json([makeMealSummary()]),
      ),
      http.get('http://localhost:8080/api/meal-plans', () =>
        HttpResponse.json([makeMealPlanSummary()]),
      ),
      http.delete(
        'http://localhost:8080/api/meals/:id',
        () => new HttpResponse(null, {status: 204}),
      ),
      http.delete(
        'http://localhost:8080/api/meal-plans/:id',
        () => new HttpResponse(null, {status: 204}),
      ),
    );
    await renderWithProviders(<MealsHubPage />, {route: '/meals'});
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });
    // Rows navigate, so they render as links carrying the destination.
    expect(screen.getByRole('link', {name: /Sunday Dinner/})).toHaveAttribute(
      'href',
      `/meals/${MEAL_ID}`,
    );
    await act(async () => {
      fireEvent.click(screen.getAllByText('Delete')[0]!);
    });
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });

    await act(async () => {
      fireEvent.click(screen.getByText('Meal plans'));
    });
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    expect(screen.getByRole('link', {name: 'New meal plan'})).toHaveAttribute(
      'href',
      '/meal-plans/new',
    );
    expect(screen.getByRole('link', {name: /This week/})).toHaveAttribute(
      'href',
      `/meal-plans/${PLAN_ID}`,
    );
    await act(async () => {
      fireEvent.click(screen.getAllByText('Delete')[0]!);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('tab', {name: 'Meals'}));
    });
    await waitFor(() => {
      expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
    });
  });

  test('deleting a meal plan removes its row from the list', async () => {
    let plans = [makeMealPlanSummary()];
    let deleted = false;
    let releaseRefetch: (() => void) | undefined;
    const refetchGate = new Promise<void>(resolve => {
      releaseRefetch = resolve;
    });
    server.use(
      http.get('http://localhost:8080/api/meals', () => HttpResponse.json([])),
      http.get('http://localhost:8080/api/meal-plans', async () => {
        // Hold the post-delete invalidation refetch open: the row must
        // disappear before it lands, which only the mutation's removal
        // of the plan from the cached list can do.
        if (deleted) {
          await refetchGate;
        }
        return HttpResponse.json(plans);
      }),
      http.delete('http://localhost:8080/api/meal-plans/:id', ({params}) => {
        plans = plans.filter(plan => plan.id !== params['id']);
        deleted = true;
        return new HttpResponse(null, {status: 204});
      }),
    );
    await renderWithProviders(<MealsHubPage />, {route: '/meals?tab=plans'});
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', {name: 'Delete This week'}));
    });
    await waitFor(() => {
      expect(screen.queryByText('This week')).not.toBeInTheDocument();
    });
    releaseRefetch?.();
    await waitFor(() => {
      expect(screen.getByText('No meal plans yet.')).toBeInTheDocument();
    });
  });

  test('does not show a plan deleted while the list was unmounted (#387)', async () => {
    let plans = [makeMealPlanSummary()];
    server.use(
      http.get('http://localhost:8080/api/meals', () => HttpResponse.json([])),
      http.get('http://localhost:8080/api/meal-plans', () =>
        HttpResponse.json(plans),
      ),
    );
    // The production QueryClient's settings (src/main.tsx): with a 30s
    // staleTime, a list refetched on return is the only thing standing
    // between a plan deleted elsewhere and a ghost row.
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {retry: false, staleTime: 30_000, refetchOnWindowFocus: false},
      },
    });
    const first = await renderWithProviders(<MealsHubPage />, {
      route: '/meals?tab=plans',
      queryClient,
    });
    await waitFor(() => {
      expect(screen.getByText('This week')).toBeInTheDocument();
    });
    first.unmount();

    // The plan is deleted while the list is not mounted (e.g. from its
    // detail page), so no hub mutation invalidates the cached list.
    plans = [];

    await renderWithProviders(<MealsHubPage />, {
      route: '/meals?tab=plans',
      queryClient,
    });
    await waitFor(() => {
      expect(screen.queryByText('This week')).not.toBeInTheDocument();
    });
    expect(screen.getByText('No meal plans yet.')).toBeInTheDocument();
  });

  test('renders satiety, omits net carbs when fiber is unknown, and omits a missing date range', async () => {
    const nutrition = {
      calories: 500,
      proteinG: 30,
      carbsG: 40,
      fatG: 10,
      fiberG: null,
      sugarG: 5,
      sodiumMg: 100,
      preparedWeightG: 200,
      satietyScore: 82,
      status: 'ready' as const,
      perDay: null,
    };
    server.use(
      http.get('http://localhost:8080/api/meals', () =>
        HttpResponse.json([makeMealSummary({nutrition})]),
      ),
      http.get('http://localhost:8080/api/meal-plans', () =>
        HttpResponse.json([
          makeMealPlanSummary({startsOn: null, endsOn: null}),
        ]),
      ),
    );
    await renderWithProviders(<MealsHubPage />);
    // Fiber unknown: no net-carbs segment; a satiety score present:
    // the satiety segment is appended after fat.
    await waitFor(() => {
      expect(
        screen.getByText(
          '1 recipe · 500 cal · 30g protein · 40g carbs · 10g fat · satiety 82',
        ),
      ).toBeInTheDocument();
    });
    await act(async () => {
      fireEvent.click(screen.getByText('Meal plans'));
    });
    // A plan with no date range (and no nutrition) is its entry count
    // alone — no date or nutrition suffixes.
    await waitFor(() => {
      expect(screen.getByText('0 entries')).toBeInTheDocument();
    });
  });

  test('renders hub subtitles from the en-XA Lingui catalog (#465)', async () => {
    const nutrition = {
      calories: 500,
      proteinG: 30,
      carbsG: 40,
      fatG: 10,
      fiberG: 5,
      sugarG: 5,
      sodiumMg: 100,
      preparedWeightG: 200,
      satietyScore: null,
      status: 'ready' as const,
      perDay: null,
    };
    server.use(
      http.get('http://localhost:8080/api/meals', () =>
        HttpResponse.json([makeMealSummary({nutrition})]),
      ),
      http.get('http://localhost:8080/api/meal-plans', () =>
        HttpResponse.json([makeMealPlanSummary({entryCount: 2, nutrition})]),
      ),
    );
    const first = await renderWithProviders(<MealsHubPage />, {
      locale: 'en-XA',
    });
    // The nutrition suffix is localized too: every label carries the
    // pseudo-locale marker, so an English suffix would fail this line.
    await waitFor(() => {
      expect(
        screen.getByText(
          '1 recipe~ · 500 cal~ · 30g protein~ · 40g carbs~ · 35g net carbs~ · 10g fat~',
        ),
      ).toBeInTheDocument();
    });
    first.unmount();
    const second = await renderWithProviders(<MealsHubPage />, {
      route: '/meals?tab=plans',
      locale: 'en-XA',
    });
    await waitFor(() => {
      expect(
        screen.getByText(
          '2 entries~~ · 2026-01-01 – 2026-01-07 · 500 cal~ · 30g protein~ · 40g carbs~ · 35g net carbs~ · 10g fat~',
        ),
      ).toBeInTheDocument();
    });
    second.unmount();
    // A four-digit count keeps its plain form: the plural selector uses
    // the numeric count, but the displayed value is interpolated as a
    // plain string — ICU `#` would render '1,000'.
    server.use(
      http.get('http://localhost:8080/api/meal-plans', () =>
        HttpResponse.json([
          makeMealPlanSummary({entryCount: 1000, nutrition}),
        ]),
      ),
    );
    await renderWithProviders(<MealsHubPage />, {
      route: '/meals?tab=plans',
      locale: 'en-XA',
    });
    await waitFor(() => {
      expect(
        screen.getByText(
          '1000 entries~~ · 2026-01-01 – 2026-01-07 · 500 cal~ · 30g protein~ · 40g carbs~ · 35g net carbs~ · 10g fat~',
        ),
      ).toBeInTheDocument();
    });
  });
});

describe('MealsHubPage suspense error contract (#1229 tranche 2)', () => {
  test('a failed hub fetch shows the error view, and Try again recovers', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let fetches = 0;
    server.use(
      http.get('http://localhost:8080/api/meals', () => {
        fetches += 1;
        if (fetches === 1) {
          return HttpResponse.json({error: 'Server error'}, {status: 500});
        }
        return HttpResponse.json([makeMealSummary()]);
      }),
      http.get('http://localhost:8080/api/meal-plans', () =>
        HttpResponse.json([makeMealPlanSummary()]),
      ),
    );
    await renderWithProviders(<MealsHubPage />);
    expect(
      await screen.findByText('Something went wrong', {}, {timeout: 5000}),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(
      () => {
        expect(screen.queryByText('Something went wrong')).toBeNull();
      },
      {timeout: 5000},
    );
    // Recovery re-runs both suspense queries and re-renders the hub;
    // under the full CI suite (coverage + parallel workers) that can
    // take longer than findByText's 1s default, which is what failed
    // on master after the @spudly/ui 23 adoption (#1437) — the error
    // view had already cleared and only the recovered list was late.
    // The assertion is unchanged; only the wait is extended, matching
    // the explicit-timeout pattern used by the other recovery tests.
    expect(
      await screen.findByText('Sunday Dinner', {}, {timeout: 5000}),
    ).toBeInTheDocument();
    consoleError.mockRestore();
  });
});
