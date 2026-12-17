import {queryKeys, shoppingListCheckedStorageKey} from '@eciperay/client';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {Route, Routes, useNavigate} from 'react-router-dom';
import {vi} from 'vitest';

import {PLAN_ID} from '../test/fixtures/meal.js';
import {server} from '../test/msw/server.js';
import {makeQueryClient, renderWithProviders} from '../test/testUtils.js';

import {ShoppingListPage} from './ShoppingListPage.js';

const renderPage = (queryClient?: ReturnType<typeof makeQueryClient>) =>
  renderWithProviders(
    <Routes>
      <Route
        path="/meal-plans/:planId/shopping-list"
        element={<ShoppingListPage />}
      />
    </Routes>,
    {
      route: `/meal-plans/${PLAN_ID}/shopping-list`,
      ...(queryClient ? {queryClient} : {}),
    },
  );

const OTHER_PLAN_ID = '00000000-0000-4000-8000-000000000099';

const GoToOtherPlan = () => {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        void navigate(`/meal-plans/${OTHER_PLAN_ID}/shopping-list`);
      }}
    >
      Other plan
    </button>
  );
};

// The web test setup's mocked Supabase session is user-1 (see test/setup.ts).
const STORAGE_KEY = shoppingListCheckedStorageKey('user-1', PLAN_ID);

describe('ShoppingListPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  test('renders shopping list', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId/shopping-list"
          element={<ShoppingListPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}/shopping-list`},
    );
    await waitFor(() => {
      expect(screen.getByText('Flour')).toBeInTheDocument();
    });
    expect(screen.getByText('Shopping list')).toBeInTheDocument();
  });

  test('renders the empty list view when the route carries no planId', async () => {
    await renderWithProviders(
      <Routes>
        <Route path="/shopping-list" element={<ShoppingListPage />} />
      </Routes>,
      {route: '/shopping-list'},
    );
    expect(screen.getByText('Shopping list')).toBeInTheDocument();
    expect(screen.getByText('No items on this list.')).toBeInTheDocument();
  });

  test('toggles checked items', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId/shopping-list"
          element={<ShoppingListPage />}
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}/shopping-list`},
    );
    const row = await screen.findByText('Flour');
    fireEvent.click(row);
    fireEvent.click(row);
    expect(row).toBeInTheDocument();
    // The DS page's row itself carries the checkbox semantics (the
    // contract the live Playwright spec locates by): role + accessible
    // name + aria-checked state on the row element.
    const checkbox = screen.getByRole('checkbox', {name: /Flour/});
    expect(checkbox).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute('aria-checked', 'true');
  });

  test('persists checked items across a remount (reload) (#323)', async () => {
    const first = await renderPage();
    const checkbox = await screen.findByRole('checkbox', {name: /Flour/});
    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute('aria-checked', 'true');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(['flour']));

    first.unmount();
    await renderPage();
    const restored = await screen.findByRole('checkbox', {name: /Flour/});
    expect(restored).toHaveAttribute('aria-checked', 'true');

    // Unchecking persists too: the stored entry is removed.
    fireEvent.click(restored);
    expect(restored).toHaveAttribute('aria-checked', 'false');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  test('does not prune from a cached list (no fetch after mount)', async () => {
    // The list comes from the query cache (seeded here; test queries use
    // staleTime: Infinity, so no fetch happens after mount). A check
    // another tab stored for a newer line — one this cached list does not
    // know yet — must survive until a fresh list arrives; pruning from
    // the cached list would delete it.
    const queryClient = makeQueryClient();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['flour', 'newer']));
    queryClient.setQueryData(queryKeys.mealPlanShoppingList(PLAN_ID), [
      {
        key: 'flour',
        name: 'Flour',
        quantity: 2,
        unit: 'cups',
        isOptional: false,
        sources: [],
      },
    ]);
    await renderPage(queryClient);
    const checkbox = await screen.findByRole('checkbox', {name: /Flour/});
    expect(checkbox).toHaveAttribute('aria-checked', 'true');
    // Give any (incorrect) pruning effect a chance to run.
    await new Promise(resolve => {
      setTimeout(resolve, 50);
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(
      JSON.stringify(['flour', 'newer']),
    );
  });

  test('tolerates the list query being removed from the cache while mounted', async () => {
    // Cache eviction under a mounted page must not crash it or prune
    // anything: the page keeps its last list and stored checks survive.
    const queryClient = makeQueryClient();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['flour']));
    await renderPage(queryClient);
    expect(await screen.findByText('Flour')).toBeInTheDocument();
    await act(async () => {
      queryClient.removeQueries({
        queryKey: queryKeys.mealPlanShoppingList(PLAN_ID),
      });
      await Promise.resolve();
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(['flour']));
  });

  test('a toggle does not prune checks stored by another tab', async () => {
    await renderPage();
    const checkbox = await screen.findByRole('checkbox', {name: /Flour/});
    // Another tab stores a check (for a line this tab's list does not
    // have yet) after this page loaded and fetched.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['other-tab-line']));
    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute('aria-checked', 'true');
    // The toggle bases its write on the latest stored set, and pruning
    // (keyed to list responses, not toggles) must not remove the other
    // tab's check against this tab's older list.
    await new Promise(resolve => {
      setTimeout(resolve, 50);
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(
      JSON.stringify(['other-tab-line', 'flour']),
    );
  });

  test('renders lines with a quantity but no unit, and with no quantity', async () => {
    server.use(
      http.get('http://localhost:8080/api/meal-plans/:id/shopping-list', () =>
        HttpResponse.json([
          {
            key: 'eggs',
            name: 'Eggs',
            quantity: 3,
            unit: null,
            isOptional: false,
            sources: [],
          },
          {
            key: 'salt',
            name: 'Salt',
            quantity: null,
            unit: null,
            isOptional: true,
            sources: [],
          },
        ]),
      ),
    );
    await renderPage();
    expect(await screen.findByText('Eggs')).toBeInTheDocument();
    expect(screen.getByText('Salt')).toBeInTheDocument();
    // Both lines render as toggleable rows: the unit-less quantity
    // crosses as the bare detail '3', and the quantity-less line
    // crosses with no quantity label at all.
    expect(screen.getByRole('checkbox', {name: /Eggs/})).toBeInTheDocument();
    expect(screen.getByRole('checkbox', {name: /Salt/})).toBeInTheDocument();
  });

  test('keeps toggling and pruning from the in-memory set after a storage write fails', async () => {
    server.use(
      http.get('http://localhost:8080/api/meal-plans/:id/shopping-list', () =>
        HttpResponse.json([
          {
            key: 'flour',
            name: 'Flour',
            quantity: 2,
            unit: 'cups',
            isOptional: false,
            sources: [],
          },
          {
            key: 'sugar',
            name: 'Sugar',
            quantity: 1,
            unit: 'cup',
            isOptional: false,
            sources: [],
          },
        ]),
      ),
    );
    const queryClient = makeQueryClient();
    // Storage writes fail (private mode / quota): the first toggle's
    // persist reports failure, so later toggles — and the pruning that
    // runs when a fresh list arrives — must base themselves on the
    // in-memory set, which holds checks that never reached storage.
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('storage unavailable');
      });
    try {
      await renderPage(queryClient);
      const flour = await screen.findByRole('checkbox', {name: /Flour/});
      fireEvent.click(flour);
      expect(flour).toHaveAttribute('aria-checked', 'true');
      const sugar = screen.getByRole('checkbox', {name: /Sugar/});
      fireEvent.click(sugar);
      expect(sugar).toHaveAttribute('aria-checked', 'true');
      // Had the second toggle re-read the (empty) stored set, Flour's
      // unsaved check would have been lost.
      expect(flour).toHaveAttribute('aria-checked', 'true');
      // A fresh list arrival re-runs pruning, now from the in-memory
      // set: both checks survive it.
      await act(async () => {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.mealPlanShoppingList(PLAN_ID),
        });
      });
      expect(flour).toHaveAttribute('aria-checked', 'true');
      expect(sugar).toHaveAttribute('aria-checked', 'true');
    } finally {
      setItem.mockRestore();
    }
  });

  test('rebases the pruning baseline when the plan changes under the mounted page', async () => {
    // Navigating between plans reuses the mounted page component with a
    // new route param: the outer component must rebase its captured
    // dataUpdateCount baseline onto the new plan, and the new plan's
    // list must load and prune against that fresh baseline.
    const otherStorageKey = shoppingListCheckedStorageKey(
      'user-1',
      OTHER_PLAN_ID,
    );
    localStorage.setItem(otherStorageKey, JSON.stringify(['flour', 'gone']));
    await renderWithProviders(
      <Routes>
        <Route
          path="/meal-plans/:planId/shopping-list"
          element={
            <>
              <ShoppingListPage />
              <GoToOtherPlan />
            </>
          }
        />
      </Routes>,
      {route: `/meal-plans/${PLAN_ID}/shopping-list`},
    );
    expect(await screen.findByText('Flour')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Other plan'}));
    // Re-query inside waitFor (#1229 tranche 2): under Suspense the
    // navigation keeps the old plan's row on screen until the new
    // plan's list settles, so a checkbox element captured up front
    // can be the outgoing plan's row, which is replaced — never
    // updated — when the new list commits.
    await waitFor(() => {
      expect(screen.getByRole('checkbox', {name: /Flour/})).toHaveAttribute(
        'aria-checked',
        'true',
      );
    });
    await waitFor(() => {
      expect(localStorage.getItem(otherStorageKey)).toBe(
        JSON.stringify(['flour']),
      );
    });
  });

  test('restores stored checks and prunes lines no longer on the list', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['flour', 'gone']));
    await renderPage();
    const checkbox = await screen.findByRole('checkbox', {name: /Flour/});
    await waitFor(() => {
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
    });
    await waitFor(() => {
      expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(['flour']));
    });
  });
});

describe('ShoppingListPage suspense error contract (#1229 tranche 2)', () => {
  test('a failed shopping-list fetch shows the error view, and Try again recovers', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let fetches = 0;
    server.use(
      http.get(
        'http://localhost:8080/api/meal-plans/:id/shopping-list',
        () => {
          fetches += 1;
          if (fetches === 1) {
            return HttpResponse.json({error: 'Server error'}, {status: 500});
          }
          return HttpResponse.json([
            {key: 'flour', name: 'Flour', quantity: 2, unit: 'cups', isOptional: false},
          ]);
        },
      ),
    );
    await renderPage();
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => {
      expect(screen.queryByText('Something went wrong')).toBeNull();
    });
    expect(await screen.findByText('Flour')).toBeInTheDocument();
    consoleError.mockRestore();
  });
});
