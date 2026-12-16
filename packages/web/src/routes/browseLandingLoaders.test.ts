import {queryKeys} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';
import type {LoaderFunctionArgs} from 'react-router-dom';
import {vi} from 'vitest';

import {makeQueryClient} from '../test/testUtils.js';

import {
  landingSsrLoader,
  recipesSsrLoader,
} from './browseLandingLoaders.js';
import type {SsrLoaderContext} from './recipeRouteLoader.js';

const API_BASE = 'http://api.test/api';

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'},
  });

const recipeRow = {id: 'r1', title: 'Own Recipe'};
const sharedRow = {id: 'r2', title: 'Shared Pasta'};
const publicRow = {id: 'r3', title: 'Public Pasta'};

/** Routes every API path the loaders can hit to a canned body. */
const stubApi = () => {
  const fetchMock = vi.fn((url: string, _init?: RequestInit) => {
    const path = String(url);
    if (path.includes('/recipes/shared-with-me')) {
      return Promise.resolve(jsonResponse([sharedRow]));
    }
    if (path.includes('/public/recipes')) {
      return Promise.resolve(jsonResponse([publicRow]));
    }
    if (path.includes('/discovery/feed')) {
      return Promise.resolve(jsonResponse([publicRow]));
    }
    if (path.includes('/discovery/saved')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/discovery/following')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/meal-plans')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/recipes')) {
      return Promise.resolve(jsonResponse([recipeRow]));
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
      access_token: 'token-1',
      user: {id: 'user-1'},
    } as unknown as Session,
  });

const callLoader = async (
  loader: typeof recipesSsrLoader,
  context: SsrLoaderContext | undefined,
  url: string,
): Promise<unknown> =>
  loader({
    params: {},
    request: new Request(url),
    context,
  } as unknown as LoaderFunctionArgs);

describe('recipesSsrLoader', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('is a no-op without an SSR loader context (browser navigation)', async () => {
    const fetchMock = stubApi();

    await expect(
      callLoader(recipesSsrLoader, undefined, 'http://localhost/recipes'),
    ).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('is a no-op with the browser router context (no SSR query client)', async () => {
    const fetchMock = stubApi();

    // React Router's browser router hands loaders its own context
    // object (a RouterContextProvider), not the SSR context: it is
    // truthy but carries no query client, and the loader must still
    // no-op instead of throwing into the route error boundary.
    await expect(
      callLoader(
        recipesSsrLoader,
        {} as SsrLoaderContext,
        'http://localhost/recipes',
      ),
    ).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('anonymous: prefetches only the public browse, as an infinite query', async () => {
    const fetchMock = stubApi();
    const context = makeContext();

    await expect(
      callLoader(recipesSsrLoader, context, 'http://localhost/recipes'),
    ).resolves.toBeNull();

    expect(fetchUrls(fetchMock)).toEqual([
      `${API_BASE}/public/recipes?sort=newest&limit=20&offset=0`,
    ]);
    expect(
      context.queryClient.getQueryData(queryKeys.publicRecipeDiscovery({})),
    ).toEqual({pages: [[publicRow]], pageParams: [0]});
  });

  test('anonymous: a header search in the URL keys the public browse', async () => {
    const fetchMock = stubApi();
    const context = makeContext();

    await callLoader(
      recipesSsrLoader,
      context,
      'http://localhost/recipes?q=pasta',
    );

    expect(fetchUrls(fetchMock)).toEqual([
      `${API_BASE}/public/recipes?search=pasta&sort=newest&limit=20&offset=0`,
    ]);
    expect(
      context.queryClient.getQueryData(
        queryKeys.publicRecipeDiscovery({search: 'pasta'}),
      ),
    ).toEqual({pages: [[publicRow]], pageParams: [0]});
  });

  test('signed-in: prefetches own, shared, the ranked feed, saved and following', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await expect(
      callLoader(recipesSsrLoader, context, 'http://localhost/recipes'),
    ).resolves.toBeNull();

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [
        `${API_BASE}/recipes?limit=20&offset=0`,
        `${API_BASE}/recipes/shared-with-me?limit=20&offset=0`,
        `${API_BASE}/discovery/feed?limit=20&offset=0`,
        `${API_BASE}/discovery/saved?limit=100`,
        `${API_BASE}/discovery/following`,
      ].sort(),
    );
    expect(context.queryClient.getQueryData(queryKeys.recipes({}))).toEqual({
      pages: [[recipeRow]],
      pageParams: [0],
    });
    expect(
      context.queryClient.getQueryData(queryKeys.sharedWithMe({})),
    ).toEqual({pages: [[sharedRow]], pageParams: [0]});
    expect(
      context.queryClient.getQueryData(queryKeys.discoveryFeed('user-1')),
    ).toEqual({pages: [[publicRow]], pageParams: [0]});
    expect(
      context.queryClient.getQueryData(queryKeys.savedRecipes('user-1')),
    ).toEqual([]);
    expect(
      context.queryClient.getQueryData(queryKeys.following('user-1')),
    ).toEqual([]);
    const ownCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith('/recipes?limit=20&offset=0'),
    );
    expect(new Headers(ownCall?.[1]?.headers).get('Authorization')).toBe(
      'Bearer token-1',
    );
  });

  test('signed-in with a search: discovery is the public search, not the feed', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();

    await callLoader(
      recipesSsrLoader,
      context,
      'http://localhost/recipes?q=pasta',
    );

    const urls = fetchUrls(fetchMock);
    expect(urls).toContain(
      `${API_BASE}/public/recipes?search=pasta&sort=newest&limit=20&offset=0`,
    );
    expect(urls.some(url => url.includes('/discovery/feed'))).toBe(false);
    expect(
      context.queryClient.getQueryData(
        queryKeys.publicRecipeDiscovery({search: 'pasta'}),
      ),
    ).toEqual({pages: [[publicRow]], pageParams: [0]});
  });

  test('a failed prefetch is tolerated and caches nothing for that key', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({error: 'boom'}, 500)),
    );
    const context = makeContext();

    await expect(
      callLoader(recipesSsrLoader, context, 'http://localhost/recipes'),
    ).resolves.toBeNull();
    expect(
      context.queryClient.getQueryData(queryKeys.publicRecipeDiscovery({})),
    ).toBeUndefined();
    expect(context.statusCodeOverride).toBeUndefined();
  });
});

describe('landingSsrLoader', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('is a no-op without an SSR loader context (browser navigation)', async () => {
    const fetchMock = stubApi();

    await expect(
      callLoader(landingSsrLoader, undefined, 'http://localhost/'),
    ).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('is a no-op with the browser router context (no SSR query client)', async () => {
    const fetchMock = stubApi();

    await expect(
      callLoader(landingSsrLoader, {} as SsrLoaderContext, 'http://localhost/'),
    ).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('anonymous: prefetches only the public recipe rail', async () => {
    const fetchMock = stubApi();
    const context = makeContext();

    await expect(
      callLoader(landingSsrLoader, context, 'http://localhost/'),
    ).resolves.toBeNull();

    expect(fetchUrls(fetchMock)).toEqual([
      `${API_BASE}/public/recipes?sort=rating&sortDir=desc&limit=10&offset=0`,
    ]);
    expect(
      context.queryClient.getQueryData(queryKeys.recipes('home-recipe-rail')),
    ).toEqual([publicRow]);
  });

  test('signed-in: also prefetches today\u2019s meal plan; recently-viewed stays client-only', async () => {
    const fetchMock = stubApi();
    const context = signedInContext();
    const today = new Date().toISOString().slice(0, 10);

    await callLoader(landingSsrLoader, context, 'http://localhost/');

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [
        `${API_BASE}/public/recipes?sort=rating&sortDir=desc&limit=10&offset=0`,
        `${API_BASE}/meal-plans`,
      ].sort(),
    );
    // An empty plan list resolves the host's query to null.
    expect(
      context.queryClient.getQueryData([
        ...queryKeys.mealPlans(),
        'home-today',
        today,
      ]),
    ).toBeNull();
    // The recently-viewed query reads browser-local history: the
    // loader must not cache an empty result over it.
    expect(
      context.queryClient.getQueryData(
        queryKeys.recipes('home-recently-viewed'),
      ),
    ).toBeUndefined();
  });

  test('signed-in with a plan covering today: loads its detail for the lead', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const plan = {
      id: 'plan-1',
      userId: 'user-1',
      title: 'This week',
      notes: null,
      startsOn: null,
      endsOn: null,
      entryCount: 1,
      nutrition: null,
      goalProgress: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
    };
    const entry = {
      type: 'meal',
      id: 'entry-1',
      mealId: 'meal-1',
      sortOrder: 0,
      quantity: 1,
      day: today,
      title: 'Pasta night',
      memberCount: 1,
      recipeCount: 1,
      nutrition: null,
    };
    const detail = {...plan, entries: [entry]};
    const fetchMock = vi.fn((url: string) => {
      const path = String(url);
      if (path.includes('/public/recipes')) {
        return Promise.resolve(jsonResponse([publicRow]));
      }
      if (path.endsWith('/meal-plans')) {
        return Promise.resolve(jsonResponse([plan]));
      }
      if (path.includes('/meal-plans/')) {
        return Promise.resolve(jsonResponse(detail));
      }
      return Promise.resolve(jsonResponse({error: 'unrouted'}, 404));
    });
    vi.stubGlobal('fetch', fetchMock);
    const context = signedInContext();

    await callLoader(landingSsrLoader, context, 'http://localhost/');

    expect(fetchUrls(fetchMock).sort()).toEqual(
      [
        `${API_BASE}/public/recipes?sort=rating&sortDir=desc&limit=10&offset=0`,
        `${API_BASE}/meal-plans`,
        `${API_BASE}/meal-plans/plan-1`,
      ].sort(),
    );
    expect(
      context.queryClient.getQueryData([
        ...queryKeys.mealPlans(),
        'home-today',
        today,
      ]),
    ).toEqual({plan: detail, entries: [entry]});
  });
});
