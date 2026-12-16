import {queryKeys} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';
import type {LoaderFunction, LoaderFunctionArgs} from 'react-router-dom';
import {vi} from 'vitest';

import {makeQueryClient} from '../test/testUtils.js';

import {
  mealDetailSsrLoader,
  mealPlanDetailSsrLoader,
  mealsHubSsrLoader,
  profileSsrLoader,
  shoppingListSsrLoader,
} from './mealsPlansProfileLoaders.js';
import type {SsrLoaderContext} from './recipeRouteLoader.js';

const API_BASE = 'http://api.test/api';

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'},
  });

const mealRow = {id: 'meal-1', title: 'Sunday Dinner'};
const planRow = {id: 'plan-1', title: 'This week'};
const planDetail = {
  ...planRow,
  entries: [
    {type: 'meal', id: 'entry-1', mealId: 'meal-1'},
    {type: 'recipe', id: 'entry-2', recipeId: 'recipe-1'},
    // A duplicate meal entry: its detail is prefetched once.
    {type: 'meal', id: 'entry-3', mealId: 'meal-1'},
  ],
};
const shoppingRow = {key: 'flour', name: 'Flour'};

/** Routes every API path the loaders can hit to a canned body. */
const stubApi = () => {
  const fetchMock = vi.fn((url: string, _init?: RequestInit) => {
    const path = String(url);
    if (
      path.includes('/meals/meal-404') ||
      path.includes('/meal-plans/plan-404')
    ) {
      return Promise.resolve(jsonResponse({error: 'not found'}, 404));
    }
    if (path.includes('/meal-plans/plan-1/shopping-list')) {
      return Promise.resolve(jsonResponse([shoppingRow]));
    }
    if (path.includes('/meal-plans/plan-bare')) {
      return Promise.resolve(jsonResponse({id: 'plan-bare', title: 'Bare'}));
    }
    if (path.endsWith('/meal-plans/')) {
      return Promise.resolve(jsonResponse({id: 'plan-empty', title: 'Empty'}));
    }
    if (path.includes('/meal-plans/plan-1')) {
      return Promise.resolve(jsonResponse(planDetail));
    }
    if (path.includes('/meal-plans')) {
      return Promise.resolve(jsonResponse([planRow]));
    }
    if (path.includes('/meals/meal-1')) {
      return Promise.resolve(jsonResponse(mealRow));
    }
    if (path.includes('/meals')) {
      return Promise.resolve(jsonResponse([mealRow]));
    }
    if (path.includes('/account/entitlement')) {
      return Promise.resolve(jsonResponse({plan: 'free'}));
    }
    if (path.includes('/account/author-display')) {
      return Promise.resolve(
        jsonResponse({displayName: 'Test User', showOnPublicRecipes: true}),
      );
    }
    if (path.includes('/discovery/show-less')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/account/family-sharing')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/account/nutrition-goals')) {
      return Promise.resolve(jsonResponse({caloriesMin: null}));
    }
    if (path.includes('/account/personal-access-tokens')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/recipes')) {
      return Promise.resolve(jsonResponse([]));
    }
    return Promise.resolve(jsonResponse({error: 'unrouted'}, 404));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const fetchUrls = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.map(([url]) => String(url));

const makeContext = (
  overrides: Partial<SsrLoaderContext> = {},
): SsrLoaderContext => ({
  apiBaseUrl: API_BASE,
  queryClient: makeQueryClient(),
  session: null,
  ...overrides,
});

const signedInContext = () =>
  makeContext({
    session: {
      access_token: 'test-token',
      user: {id: 'user-1'},
    } as unknown as Session,
  });

const callLoader = async (
  loader: LoaderFunction,
  context: SsrLoaderContext | undefined,
  url: string,
  params: Record<string, string> = {},
): Promise<unknown> =>
  loader({
    params,
    request: new Request(url),
    context,
  } as unknown as LoaderFunctionArgs);

const allLoaders: [string, LoaderFunction, Record<string, string>][] = [
  ['mealsHubSsrLoader', mealsHubSsrLoader, {}],
  ['mealDetailSsrLoader', mealDetailSsrLoader, {mealId: 'meal-1'}],
  ['mealPlanDetailSsrLoader', mealPlanDetailSsrLoader, {planId: 'plan-1'}],
  ['shoppingListSsrLoader', shoppingListSsrLoader, {planId: 'plan-1'}],
  ['profileSsrLoader', profileSsrLoader, {}],
];

describe('signed-in SSR loaders (#984 R3)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  for (const [name, loader, params] of allLoaders) {
    test(`${name} is a no-op without an SSR loader context (browser navigation)`, async () => {
      const fetchMock = stubApi();

      await expect(
        callLoader(loader, undefined, 'http://localhost/x', params),
      ).resolves.toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    test(`${name} is a no-op with the browser router context (no SSR query client)`, async () => {
      const fetchMock = stubApi();

      await expect(
        callLoader(loader, {} as SsrLoaderContext, 'http://localhost/x', params),
      ).resolves.toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    test(`${name} answers a session-less server request with the login redirect and fetches nothing`, async () => {
      const fetchMock = stubApi();
      const context = makeContext();

      let thrown: unknown;
      try {
        await callLoader(loader, context, 'http://localhost/x', params);
      } catch (error) {
        thrown = error;
      }

      // A thrown redirect Response is how a loader makes the
      // static handler answer with a real redirect — not client JS.
      expect(thrown).toBeInstanceOf(Response);
      expect((thrown as Response).status).toBe(302);
      expect((thrown as Response).headers.get('Location')).toBe('/login');
      expect(fetchMock).not.toHaveBeenCalled();
    });
  }

  test('mealsHubSsrLoader prefetches the meals and meal-plans lists under their exact keys, with the bearer token', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await expect(
      callLoader(mealsHubSsrLoader, context, 'http://localhost/meals'),
    ).resolves.toBeNull();

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [`${API_BASE}/meals`, `${API_BASE}/meal-plans`].sort(),
    );
    expect(context.queryClient.getQueryData(queryKeys.meals())).toEqual([
      mealRow,
    ]);
    expect(context.queryClient.getQueryData(queryKeys.mealPlans())).toEqual([
      planRow,
    ]);
    const call = fetchMock.mock.calls[0];
    expect(new Headers(call?.[1]?.headers).get('Authorization')).toBe(
      'Bearer test-token',
    );
  });

  test('mealDetailSsrLoader prefetches the meal under its exact key', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      mealDetailSsrLoader,
      context,
      'http://localhost/meals/meal-1',
      {mealId: 'meal-1'},
    );

    expect(fetchUrls(fetchMock)).toEqual([`${API_BASE}/meals/meal-1`]);
    expect(context.queryClient.getQueryData(queryKeys.meal('meal-1'))).toEqual(
      mealRow,
    );
    expect(context.statusCodeOverride).toBeUndefined();
  });

  test('mealDetailSsrLoader records the API status when the meal fetch fails', async () => {
    stubApi();
    const context = signedInContext();

    // meal-404 is unrouted in the stub, which answers 404.
    await expect(
      callLoader(
        mealDetailSsrLoader,
        context,
        'http://localhost/meals/meal-404',
        {mealId: 'meal-404'},
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
    expect(
      context.queryClient.getQueryData(queryKeys.meal('meal-404')),
    ).toBeUndefined();
  });

  test('mealPlanDetailSsrLoader prefetches the plan and each meal entry detail once', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      mealPlanDetailSsrLoader,
      context,
      'http://localhost/meal-plans/plan-1',
      {planId: 'plan-1'},
    );

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [`${API_BASE}/meal-plans/plan-1`, `${API_BASE}/meals/meal-1`].sort(),
    );
    expect(
      context.queryClient.getQueryData(queryKeys.mealPlan('plan-1')),
    ).toEqual(planDetail);
    expect(context.queryClient.getQueryData(queryKeys.meal('meal-1'))).toEqual(
      mealRow,
    );
  });

  test('mealPlanDetailSsrLoader records the API status when the plan fetch fails', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        mealPlanDetailSsrLoader,
        context,
        'http://localhost/meal-plans/plan-404',
        {planId: 'plan-404'},
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
    // No plan, so no entry meal fetches follow.
    expect(fetchUrls(fetchMock)).toEqual([`${API_BASE}/meal-plans/plan-404`]);
  });

  test('shoppingListSsrLoader prefetches the shopping list under its exact key', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      shoppingListSsrLoader,
      context,
      'http://localhost/meal-plans/plan-1/shopping-list',
      {planId: 'plan-1'},
    );

    expect(fetchUrls(fetchMock)).toEqual([
      `${API_BASE}/meal-plans/plan-1/shopping-list`,
    ]);
    expect(
      context.queryClient.getQueryData(
        queryKeys.mealPlanShoppingList('plan-1'),
      ),
    ).toEqual([shoppingRow]);
  });

  test('mealDetailSsrLoader records 500 when the meal fetch fails without an API status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('network down'))),
    );
    const context = signedInContext();

    await expect(
      callLoader(
        mealDetailSsrLoader,
        context,
        'http://localhost/meals/meal-1',
        {mealId: 'meal-1'},
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(500);
  });

  test('mealPlanDetailSsrLoader tolerates a plan with no entries', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        mealPlanDetailSsrLoader,
        context,
        'http://localhost/meal-plans/plan-bare',
        {planId: 'plan-bare'},
      ),
    ).resolves.toBeNull();

    expect(fetchUrls(fetchMock)).toEqual([
      `${API_BASE}/meal-plans/plan-bare`,
    ]);
    expect(
      context.queryClient.getQueryData(queryKeys.mealPlan('plan-bare')),
    ).toEqual({id: 'plan-bare', title: 'Bare'});
  });

  test('shoppingListSsrLoader records the API status when the shopping-list fetch fails', async () => {
    stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        shoppingListSsrLoader,
        context,
        'http://localhost/meal-plans/plan-404/shopping-list',
        {planId: 'plan-404'},
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
    expect(
      context.queryClient.getQueryData(
        queryKeys.mealPlanShoppingList('plan-404'),
      ),
    ).toBeUndefined();
  });

  test('the id loaders tolerate a missing route param', async () => {
    stubApi();
    const context = signedInContext();

    await expect(
      callLoader(mealDetailSsrLoader, context, 'http://localhost/meals/'),
    ).resolves.toBeNull();
    await expect(
      callLoader(
        mealPlanDetailSsrLoader,
        context,
        'http://localhost/meal-plans/',
      ),
    ).resolves.toBeNull();
    await expect(
      callLoader(
        shoppingListSsrLoader,
        context,
        'http://localhost/meal-plans//shopping-list',
      ),
    ).resolves.toBeNull();
  });

  test('profileSsrLoader prefetches every profile query under its exact key', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(profileSsrLoader, context, 'http://localhost/profile');

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [
        `${API_BASE}/account/entitlement`,
        `${API_BASE}/account/author-display`,
        `${API_BASE}/discovery/show-less`,
        `${API_BASE}/account/family-sharing`,
        `${API_BASE}/account/nutrition-goals`,
        `${API_BASE}/account/personal-access-tokens`,
        `${API_BASE}/recipes?limit=100&offset=0`,
      ].sort(),
    );
    const {queryClient} = context;
    expect(queryClient.getQueryData(queryKeys.entitlement('user-1'))).toEqual({
      plan: 'free',
    });
    expect(
      queryClient.getQueryData(queryKeys.authorDisplay('user-1')),
    ).toEqual({displayName: 'Test User', showOnPublicRecipes: true});
    expect(queryClient.getQueryData(queryKeys.showLess('user-1'))).toEqual([]);
    expect(
      queryClient.getQueryData(queryKeys.familySharing('user-1')),
    ).toEqual([]);
    expect(queryClient.getQueryData(queryKeys.nutritionGoals())).toEqual({
      caloriesMin: null,
    });
    expect(
      queryClient.getQueryData(queryKeys.personalAccessTokens()),
    ).toEqual([]);
    expect(queryClient.getQueryData(['recipes', 'export-all'])).toEqual([]);
  });

  test('a failed list prefetch is tolerated and simply not dehydrated', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(jsonResponse({error: 'down'}, 500)),
    );
    vi.stubGlobal('fetch', fetchMock);
    const context = signedInContext();

    await expect(
      callLoader(mealsHubSsrLoader, context, 'http://localhost/meals'),
    ).resolves.toBeNull();
    expect(
      context.queryClient.getQueryData(queryKeys.meals()),
    ).toBeUndefined();
  });
});
