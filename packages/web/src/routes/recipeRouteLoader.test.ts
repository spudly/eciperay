import {queryKeys} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';
import type {LoaderFunctionArgs} from 'react-router-dom';
import {vi} from 'vitest';

import {makeQueryClient} from '../test/testUtils.js';

import {
  absoluteApiBaseUrl,
  recipeSsrLoader,
  type SsrLoaderContext,
} from './recipeRouteLoader.js';

const API_BASE = 'http://api.test/api';

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json'},
  });

const publicRecipeBody = {
  recipe: {id: 'r1', title: 'Test Recipe'},
  canonicalSlug: 'test-recipe',
  communityRating: null,
  viewerRating: null,
  viewerRatingIsStale: false,
};

const makeContext = (
  overrides: Partial<SsrLoaderContext> = {},
): SsrLoaderContext => ({
  apiBaseUrl: API_BASE,
  queryClient: makeQueryClient(),
  session: null,
  ...overrides,
});

const callLoader = (
  context: SsrLoaderContext | undefined,
  url: string,
  params: Record<string, string | undefined>,
): Promise<unknown> =>
  recipeSsrLoader({
    params,
    request: new Request(url),
    context,
  } as unknown as LoaderFunctionArgs);

const fetchCalls = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.map(([url]) => String(url));

describe('absoluteApiBaseUrl', () => {
  test('completes a relative base with the request origin', () => {
    expect(absoluteApiBaseUrl('http://localhost:8080', '/api')).toBe(
      'http://localhost:8080/api',
    );
  });

  test('passes an absolute base through', () => {
    expect(absoluteApiBaseUrl('http://localhost:8080', API_BASE)).toBe(
      API_BASE,
    );
  });
});

describe('recipeSsrLoader', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('is a no-op without an SSR loader context (browser navigation)', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      callLoader(undefined, 'http://localhost/recipe/r1/test-recipe', {
        id: 'r1',
        slug: 'test-recipe',
      }),
    ).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('tolerates a match without an id param', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(publicRecipeBody));
    vi.stubGlobal('fetch', fetchMock);
    const context = makeContext();

    const thrown: unknown = await callLoader(
      context,
      'http://localhost/recipe/',
      {},
    ).catch((error: unknown) => error);

    expect(thrown).toBeInstanceOf(Response);
    expect(fetchCalls(fetchMock)).toEqual([`${API_BASE}/public/recipes/`]);
  });

  test('prefetches the public recipe under the exact key the page reads', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(publicRecipeBody));
    vi.stubGlobal('fetch', fetchMock);
    const context = makeContext();

    await expect(
      callLoader(context, 'http://localhost/recipe/r1/test-recipe', {
        id: 'r1',
        slug: 'test-recipe',
      }),
    ).resolves.toBeNull();

    expect(fetchCalls(fetchMock)).toEqual([
      `${API_BASE}/public/recipes/r1/test-recipe`,
    ]);
    expect(
      context.queryClient.getQueryData([
        ...queryKeys.publicRecipe('r1', 'test-recipe', undefined),
        'anonymous',
      ]),
    ).toEqual(publicRecipeBody);
    expect(context.statusCodeOverride).toBeUndefined();
  });

  test('redirects the bare-ID form to the canonical slugged URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(publicRecipeBody));
    vi.stubGlobal('fetch', fetchMock);
    const context = makeContext();

    const thrown: unknown = await callLoader(
      context,
      'http://localhost/recipe/r1',
      {id: 'r1', slug: undefined},
    ).catch((error: unknown) => error);

    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).status).toBe(302);
    expect((thrown as Response).headers.get('Location')).toBe(
      '/recipe/r1/test-recipe',
    );
    expect(fetchCalls(fetchMock)).toEqual([
      `${API_BASE}/public/recipes/r1`,
    ]);
  });

  test('redirects a stale slug, preserving the share token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(publicRecipeBody));
    vi.stubGlobal('fetch', fetchMock);
    const context = makeContext();

    const thrown: unknown = await callLoader(
      context,
      'http://localhost/recipe/r1/stale-slug?t=share-1',
      {id: 'r1', slug: 'stale-slug'},
    ).catch((error: unknown) => error);

    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).headers.get('Location')).toBe(
      '/recipe/r1/test-recipe?t=share-1',
    );
  });

  test('prefetches the authenticated recipe and current user for a signed-in viewer', async () => {
    const session = {
      access_token: 'token-1',
      user: {id: 'user-1'},
    } as unknown as Session;
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/public/recipes/')) {
        return Promise.resolve(jsonResponse(publicRecipeBody));
      }
      if (url.includes('/auth/me')) {
        return Promise.resolve(jsonResponse({id: 'user-1'}));
      }
      // The authenticated recipe 404s (not the viewer's recipe): the
      // loader tolerates it — the page's own fetch decides the state.
      return Promise.resolve(jsonResponse({error: 'not found'}, 404));
    });
    vi.stubGlobal('fetch', fetchMock);
    const context = makeContext({session});

    await expect(
      callLoader(context, 'http://localhost/recipe/r1/test-recipe', {
        id: 'r1',
        slug: 'test-recipe',
      }),
    ).resolves.toBeNull();

    expect(
      context.queryClient.getQueryData(queryKeys.currentUser('user-1')),
    ).toEqual({id: 'user-1'});
    expect(
      context.queryClient.getQueryData([
        ...queryKeys.publicRecipe('r1', 'test-recipe', undefined),
        'user-1',
      ]),
    ).toEqual(publicRecipeBody);
    const publicCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes('/public/recipes/'),
    );
    expect(
      (publicCall?.[1] as {headers: Record<string, string>}).headers[
        'Authorization'
      ],
    ).toBe('Bearer token-1');
    expect(context.statusCodeOverride).toBeUndefined();
  });

  test('records the API status when the public fetch fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({error: 'Recipe not found'}, 404));
    vi.stubGlobal('fetch', fetchMock);
    const context = makeContext();

    await expect(
      callLoader(context, 'http://localhost/recipe/missing/test-recipe', {
        id: 'missing',
        slug: 'test-recipe',
      }),
    ).resolves.toBeNull();
    expect(context.statusCodeOverride).toBe(404);
  });

  test('records 403 for a denied share link', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({error: 'Recipe access denied'}, 403));
    vi.stubGlobal('fetch', fetchMock);
    const context = makeContext();

    await expect(
      callLoader(context, 'http://localhost/recipe/r1/test-recipe', {
        id: 'r1',
        slug: 'test-recipe',
      }),
    ).resolves.toBeNull();
    expect(context.statusCodeOverride).toBe(403);
  });

  test('records 500 when the fetch fails without an HTTP status', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetchMock);
    const context = makeContext();

    await expect(
      callLoader(context, 'http://localhost/recipe/r1/test-recipe', {
        id: 'r1',
        slug: 'test-recipe',
      }),
    ).resolves.toBeNull();
    expect(context.statusCodeOverride).toBe(500);
  });
});
