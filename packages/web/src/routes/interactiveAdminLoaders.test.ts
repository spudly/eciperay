import {queryKeys} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';
import type {LoaderFunction, LoaderFunctionArgs} from 'react-router-dom';
import {vi} from 'vitest';

import {makeQueryClient} from '../test/testUtils.js';

import {
  adminDataQualitySsrLoader,
  adminLandingSsrLoader,
  adminUsersSsrLoader,
  importReviewSsrLoader,
  mealEditSsrLoader,
  mealPlanEditSsrLoader,
  recipeEditSsrLoader,
  shellOnlySsrLoader,
  tagsSsrLoader,
  versionEditSsrLoader,
} from './interactiveAdminLoaders.js';
import type {SsrLoaderContext} from './recipeRouteLoader.js';

const API_BASE = 'http://api.test/api';

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'},
  });

const recipeRow = {id: 'recipe-1', title: 'Test Recipe'};
const versionRow = {
  id: 'version-1',
  recipeId: 'recipe-1',
  derivedFromVersionId: 'version-0',
};
const parentVersionRow = {
  id: 'version-0',
  recipeId: 'recipe-1',
  derivedFromVersionId: null,
};
const mealRow = {id: 'meal-1', title: 'Sunday Dinner'};
const planRow = {id: 'plan-1', title: 'This week'};
const meRow = {id: 'user-1', isAdmin: true};
const tagRow = {id: 'tag-1', name: 'Weeknight'};
const dataQualityRow = {recipes: [], total: 0};
const adminUsersRow = {users: [], total: 0};

/** Routes every API path the loaders can hit to a canned body. */
const stubApi = () => {
  const fetchMock = vi.fn((url: string, _init?: RequestInit) => {
    const path = String(url);
    if (
      path.includes('/recipes/recipe-404') ||
      path.includes('/versions/version-404')
    ) {
      return Promise.resolve(jsonResponse({error: 'not found'}, 404));
    }
    if (path.includes('/recipes/recipe-1/versions/version-1')) {
      return Promise.resolve(jsonResponse(versionRow));
    }
    if (path.includes('/recipes/recipe-1/versions/version-0')) {
      return Promise.resolve(jsonResponse(parentVersionRow));
    }
    if (path.includes('/recipes/recipe-1')) {
      return Promise.resolve(jsonResponse(recipeRow));
    }
    if (path.includes('/meals/meal-404')) {
      return Promise.resolve(jsonResponse({error: 'not found'}, 404));
    }
    if (path.includes('/meal-plans/plan-404')) {
      return Promise.resolve(jsonResponse({error: 'not found'}, 404));
    }
    if (path.includes('/meals/meal-1')) {
      return Promise.resolve(jsonResponse(mealRow));
    }
    if (path.includes('/meal-plans/plan-1')) {
      return Promise.resolve(jsonResponse(planRow));
    }
    if (path.includes('/meal-plans')) {
      return Promise.resolve(jsonResponse([planRow]));
    }
    if (path.includes('/meals')) {
      return Promise.resolve(jsonResponse([mealRow]));
    }
    if (path.includes('/auth/me')) {
      return Promise.resolve(jsonResponse(meRow));
    }
    if (path.includes('/tags')) {
      return Promise.resolve(jsonResponse([tagRow]));
    }
    if (path.includes('/admin/data-quality')) {
      return Promise.resolve(jsonResponse(dataQualityRow));
    }
    if (path.includes('/admin/users')) {
      return Promise.resolve(jsonResponse(adminUsersRow));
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
  ['shellOnlySsrLoader', shellOnlySsrLoader, {}],
  ['recipeEditSsrLoader', recipeEditSsrLoader, {recipeId: 'recipe-1'}],
  ['importReviewSsrLoader', importReviewSsrLoader, {recipeId: 'recipe-1'}],
  [
    'versionEditSsrLoader',
    versionEditSsrLoader,
    {recipeId: 'recipe-1', versionId: 'version-1'},
  ],
  ['mealEditSsrLoader', mealEditSsrLoader, {mealId: 'meal-1'}],
  ['mealPlanEditSsrLoader', mealPlanEditSsrLoader, {planId: 'plan-1'}],
  ['adminLandingSsrLoader', adminLandingSsrLoader, {}],
  ['tagsSsrLoader', tagsSsrLoader, {}],
  ['adminDataQualitySsrLoader', adminDataQualitySsrLoader, {}],
  ['adminUsersSsrLoader', adminUsersSsrLoader, {}],
];

describe('interactive and admin SSR loaders (#984 R4)', () => {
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

  test('shellOnlySsrLoader fetches nothing for a signed-in request', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await expect(
      callLoader(shellOnlySsrLoader, context, 'http://localhost/add'),
    ).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('recipeEditSsrLoader prefetches the recipe under its exact key, with the bearer token', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      recipeEditSsrLoader,
      context,
      'http://localhost/recipes/recipe-1/edit',
      {recipeId: 'recipe-1'},
    );

    expect(fetchUrls(fetchMock)).toEqual([`${API_BASE}/recipes/recipe-1`]);
    expect(
      context.queryClient.getQueryData(queryKeys.recipe('recipe-1')),
    ).toEqual(recipeRow);
    expect(context.statusCodeOverride).toBeUndefined();
    const call = fetchMock.mock.calls[0];
    expect(new Headers(call?.[1]?.headers).get('Authorization')).toBe(
      'Bearer test-token',
    );
  });

  test('recipeEditSsrLoader records the API status when the recipe fetch fails', async () => {
    stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        recipeEditSsrLoader,
        context,
        'http://localhost/recipes/recipe-404/edit',
        {recipeId: 'recipe-404'},
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
    expect(
      context.queryClient.getQueryData(queryKeys.recipe('recipe-404')),
    ).toBeUndefined();
  });

  test('importReviewSsrLoader prefetches the reviewed recipe under its exact key', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      importReviewSsrLoader,
      context,
      'http://localhost/import/review/recipe-1',
      {recipeId: 'recipe-1'},
    );

    expect(fetchUrls(fetchMock)).toEqual([`${API_BASE}/recipes/recipe-1`]);
    expect(
      context.queryClient.getQueryData(queryKeys.recipe('recipe-1')),
    ).toEqual(recipeRow);
  });

  test('versionEditSsrLoader prefetches the version and its parent version', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      versionEditSsrLoader,
      context,
      'http://localhost/recipes/recipe-1/versions/version-1/edit',
      {recipeId: 'recipe-1', versionId: 'version-1'},
    );

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [
        `${API_BASE}/recipes/recipe-1/versions/version-1`,
        `${API_BASE}/recipes/recipe-1/versions/version-0`,
      ].sort(),
    );
    expect(
      context.queryClient.getQueryData(
        queryKeys.version('recipe-1', 'version-1'),
      ),
    ).toEqual(versionRow);
    expect(
      context.queryClient.getQueryData(
        queryKeys.version('recipe-1', 'version-0'),
      ),
    ).toEqual(parentVersionRow);
    expect(context.statusCodeOverride).toBeUndefined();
  });

  test('versionEditSsrLoader records the API status when the version fetch fails and fetches no parent', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        versionEditSsrLoader,
        context,
        'http://localhost/recipes/recipe-1/versions/version-404/edit',
        {recipeId: 'recipe-1', versionId: 'version-404'},
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
    expect(fetchUrls(fetchMock)).toEqual([
      `${API_BASE}/recipes/recipe-1/versions/version-404`,
    ]);
  });

  test('mealEditSsrLoader prefetches the meal under its exact key', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      mealEditSsrLoader,
      context,
      'http://localhost/meals/meal-1/edit',
      {mealId: 'meal-1'},
    );

    expect(fetchUrls(fetchMock)).toEqual([`${API_BASE}/meals/meal-1`]);
    expect(context.queryClient.getQueryData(queryKeys.meal('meal-1'))).toEqual(
      mealRow,
    );
  });

  test('mealEditSsrLoader records the API status when the meal fetch fails', async () => {
    stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        mealEditSsrLoader,
        context,
        'http://localhost/meals/meal-404/edit',
        {mealId: 'meal-404'},
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
  });

  test('mealPlanEditSsrLoader prefetches the plan and the meals list for the edit form', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      mealPlanEditSsrLoader,
      context,
      'http://localhost/meal-plans/plan-1/edit',
      {planId: 'plan-1'},
    );

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [`${API_BASE}/meal-plans/plan-1`, `${API_BASE}/meals`].sort(),
    );
    expect(
      context.queryClient.getQueryData(queryKeys.mealPlan('plan-1')),
    ).toEqual(planRow);
    expect(context.queryClient.getQueryData(queryKeys.meals())).toEqual([
      mealRow,
    ]);
  });

  test('mealPlanEditSsrLoader prefetches only the meals list for the create form', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      mealPlanEditSsrLoader,
      context,
      'http://localhost/meal-plans/new',
    );

    expect(fetchUrls(fetchMock)).toEqual([`${API_BASE}/meals`]);
    expect(context.queryClient.getQueryData(queryKeys.meals())).toEqual([
      mealRow,
    ]);
  });

  test('adminLandingSsrLoader prefetches only the current user', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(adminLandingSsrLoader, context, 'http://localhost/admin');

    expect(fetchUrls(fetchMock)).toEqual([`${API_BASE}/auth/me`]);
    expect(
      context.queryClient.getQueryData(queryKeys.currentUser('user-1')),
    ).toEqual(meRow);
  });

  test('tagsSsrLoader prefetches the current user and the tags list', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(tagsSsrLoader, context, 'http://localhost/tags');

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [`${API_BASE}/auth/me`, `${API_BASE}/tags`].sort(),
    );
    expect(context.queryClient.getQueryData(queryKeys.tags())).toEqual([
      tagRow,
    ]);
  });

  test('adminDataQualitySsrLoader prefetches the current user and the queue', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      adminDataQualitySsrLoader,
      context,
      'http://localhost/admin/data-quality',
    );

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [`${API_BASE}/auth/me`, `${API_BASE}/admin/data-quality`].sort(),
    );
    expect(
      context.queryClient.getQueryData(queryKeys.adminDataQuality()),
    ).toEqual(dataQualityRow);
  });

  test('versionEditSsrLoader fetches no parent for a version with no derived-from parent', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      versionEditSsrLoader,
      context,
      'http://localhost/recipes/recipe-1/versions/version-0/edit',
      {recipeId: 'recipe-1', versionId: 'version-0'},
    );

    expect(fetchUrls(fetchMock)).toEqual([
      `${API_BASE}/recipes/recipe-1/versions/version-0`,
    ]);
    expect(
      context.queryClient.getQueryData(
        queryKeys.version('recipe-1', 'version-0'),
      ),
    ).toEqual(parentVersionRow);
  });

  test('mealPlanEditSsrLoader records the API status when the plan fetch fails and still prefetches the meals list', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        mealPlanEditSsrLoader,
        context,
        'http://localhost/meal-plans/plan-404/edit',
        {planId: 'plan-404'},
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
    expect(fetchUrls(fetchMock).sort()).toEqual(
      [`${API_BASE}/meal-plans/plan-404`, `${API_BASE}/meals`].sort(),
    );
    expect(context.queryClient.getQueryData(queryKeys.meals())).toEqual([
      mealRow,
    ]);
  });

  test('recipeEditSsrLoader tolerates a missing recipe param', async () => {
    stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        recipeEditSsrLoader,
        context,
        'http://localhost/recipes//edit',
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
  });

  test('tagsSsrLoader tolerates a failed current-user prefetch', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, _init?: RequestInit) => {
        if (String(url).includes('/auth/me')) {
          return Promise.resolve(jsonResponse({error: 'down'}, 500));
        }
        return Promise.resolve(jsonResponse([tagRow]));
      }),
    );
    const context = signedInContext();

    await expect(
      callLoader(tagsSsrLoader, context, 'http://localhost/tags'),
    ).resolves.toBeNull();

    expect(context.queryClient.getQueryData(queryKeys.tags())).toEqual([
      tagRow,
    ]);
    expect(
      context.queryClient.getQueryData(queryKeys.currentUser('user-1')),
    ).toBeUndefined();
  });

  test('importReviewSsrLoader tolerates a missing recipe param', async () => {
    stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        importReviewSsrLoader,
        context,
        'http://localhost/import/review/',
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
  });

  test('versionEditSsrLoader tolerates missing recipe and version params', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await expect(
      callLoader(
        versionEditSsrLoader,
        context,
        'http://localhost/recipes//versions//edit',
      ),
    ).resolves.toBeNull();

    expect(context.statusCodeOverride).toBe(404);
    expect(fetchUrls(fetchMock)).toEqual([`${API_BASE}/recipes//versions/`]);
  });

  test('mealEditSsrLoader tolerates a missing meal param', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await expect(
      callLoader(mealEditSsrLoader, context, 'http://localhost/meals//edit'),
    ).resolves.toBeNull();

    expect(fetchUrls(fetchMock)).toEqual([`${API_BASE}/meals/`]);
  });

  test('adminUsersSsrLoader prefetches the current user and the users list at the host page size', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      adminUsersSsrLoader,
      context,
      'http://localhost/admin/users',
    );

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [`${API_BASE}/auth/me`, `${API_BASE}/admin/users?pageSize=1000`].sort(),
    );
    expect(context.queryClient.getQueryData(queryKeys.adminUsers())).toEqual(
      adminUsersRow,
    );
  });
});
