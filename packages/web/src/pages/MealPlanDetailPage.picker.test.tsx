import {act, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';
import {vi} from 'vitest';

import type {MealPlanDetailPageProps} from '@eciperay/client';

import {
  makeMealPlanDetail,
  makeMealSummary,
  MEAL_ID,
  PLAN_ID,
} from '../test/fixtures/meal.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {MealPlanDetailPage} from './MealPlanDetailPage.js';

// The entry picker's onSelect maps the DS option the panel reports
// back to a host picker option by its `kind:id` pair (#811). A
// selection whose option is no longer among the host's options
// (a search refresh landed between the panel rendering and the
// press) cannot be produced through the rendered panel — the
// re-render replaces the rows and their handler together — so,
// like the DndContext capture in MealPlanDetailPage.test.tsx,
// this file captures the props through a pass-through DS page
// and invokes the picker handlers directly, exactly as the
// panel would. Everything else from @eciperay/client is the real
// implementation. The capture must mock @eciperay/client, not
// @spudly/ui (#1012): since the migration the web route page
// renders the DS page through the client's MealPlanDetailPage
// host module, so a @spudly/ui mock no longer intercepts the
// component the route page actually renders (the client's own
// @spudly/ui copy resolves separately) and the capture stays
// null while the real DS page renders.
const capturedViewProps: {current: MealPlanDetailPageProps | null} = {
  current: null,
};

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  const React = await import('react');
  return {
    ...actual,
    MealPlanDetailPage: (props: MealPlanDetailPageProps) => {
      capturedViewProps.current = props;
      return React.createElement(
        'div',
        null,
        props.state === 'ready' ? props.title : props.state,
      );
    },
  };
});

const API = 'http://localhost:8080';
const MEAL2_ID = '00000000-0000-4000-8000-000000000011';

describe('MealPlanDetailPage entry picker selection mapping (#811)', () => {
  test('maps options to DS rows and drops a selection with no host option', async () => {
    const putBodies: unknown[] = [];
    server.use(
      http.get(`${API}/api/meal-plans/${PLAN_ID}`, () =>
        HttpResponse.json(makeMealPlanDetail()),
      ),
      http.get(`${API}/api/meals`, () =>
        HttpResponse.json([
          makeMealSummary(),
          makeMealSummary({id: MEAL2_ID, title: 'Second Dinner'}),
        ]),
      ),
      http.put(`${API}/api/meal-plans/${PLAN_ID}`, async ({request}) => {
        putBodies.push(await request.json());
        return HttpResponse.json(makeMealPlanDetail());
      }),
    );

    await renderWithProviders(
      <Routes>
        <Route path="/meal-plans/:planId" element={<MealPlanDetailPage />} />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}`},
    );
    await waitFor(() => {
      expect(capturedViewProps.current?.state).toBe('ready');
    });

    // Open the meal picker for a day, as the DS page's Add intent
    // reports it, and wait for the meals query to supply options.
    act(() => {
      if (capturedViewProps.current?.state === 'ready') {
        capturedViewProps.current.onAddMealToDay?.({
          id: '2026-01-01',
          label: 'Thursday',
          entries: [],
          dailyTotals: [],
        });
      }
    });
    await waitFor(() => {
      expect(
        capturedViewProps.current?.state === 'ready'
          ? capturedViewProps.current.entryPicker?.options
          : undefined,
      ).toHaveLength(2);
    });
    const picker = () =>
      capturedViewProps.current?.state === 'ready'
        ? capturedViewProps.current.entryPicker
        : null;
    // The host options map to DS rows keyed by `kind:id`, with the
    // kind prefix and the Add accessibility label composed here.
    expect(picker()?.options).toEqual([
      {
        id: `meal:${MEAL_ID}`,
        label: 'Sunday Dinner',
        prefix: 'Meal · ',
        accessibilityLabel: 'Add Sunday Dinner',
      },
      {
        id: `meal:${MEAL2_ID}`,
        label: 'Second Dinner',
        prefix: 'Meal · ',
        accessibilityLabel: 'Add Second Dinner',
      },
    ]);
    expect(picker()?.title).toBe('Add a meal to 2026-01-01');

    // A stale selection: the reported option id maps back to no
    // host option, so onSelect drops it — no add is performed and
    // the picker stays open.
    act(() => {
      picker()?.onSelect({
        id: 'meal:no-longer-an-option',
        label: 'Ghost Meal',
        accessibilityLabel: 'Add Ghost Meal',
      });
    });
    expect(picker()).not.toBeNull();
    expect(putBodies).toHaveLength(0);

    // A live selection maps back to its host option: the add is
    // PUT to the plan and the picker closes.
    const secondOption = picker()?.options[1];
    act(() => {
      if (secondOption) {
        picker()?.onSelect(secondOption);
      }
    });
    await waitFor(() => {
      expect(putBodies).toHaveLength(1);
    });
    expect(picker()).toBeNull();
    const body = putBodies[0] as {
      entries: {mealId?: string; day?: string | null}[];
    };
    expect(body.entries.at(-1)).toMatchObject({
      mealId: MEAL2_ID,
      day: '2026-01-01',
    });
  });
});
