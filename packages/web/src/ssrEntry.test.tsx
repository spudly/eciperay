import {Writable} from 'node:stream';

import {http, HttpResponse} from 'msw';
import type {PipeableStream} from 'react-dom/server';
import {vi} from 'vitest';

import type {AppSsrRequest} from './lib/ssrContract.js';
import {appSsrRenderer} from './ssrEntry.js';
import {server} from './test/msw/server.js';

const collectStream = (stream: PipeableStream): Promise<string> =>
  new Promise(resolve => {
    let html = '';
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        html += String(chunk);
        callback();
      },
      final(callback) {
        resolve(html);
        callback();
      },
    });
    stream.pipe(sink);
  });

const makeRequest = (
  url: string,
  overrides: Partial<AppSsrRequest> = {},
): AppSsrRequest => ({
  apiOrigin: 'http://localhost:8080',
  assets: {scripts: ['/assets/index-test.js'], styles: ['/assets/index-test.css']},
  url,
  ...overrides,
});

const renderHtml = async (request: AppSsrRequest): Promise<string> => {
  const stream = await appSsrRenderer.render(request, {
    onShellReady() {
      // The stream is collected by the caller below.
    },
    onShellError(error) {
      throw error;
    },
    onError(error) {
      throw error;
    },
  });
  return collectStream(stream);
};

describe('appSsrRenderer (#984)', () => {
  test('query reports 200 for a page in the route tree', async () => {
    await expect(
      appSsrRenderer.query(makeRequest('http://localhost/privacy')),
    ).resolves.toEqual({redirectLocation: null, statusCode: 200});
  });

  test('query reports the redirect for the app recipe path', async () => {
    await expect(
      appSsrRenderer.query(
        makeRequest('http://localhost/recipes/abc-123/some-slug'),
      ),
    ).resolves.toEqual({
      redirectLocation: '/recipe/abc-123/some-slug',
      statusCode: 302,
    });
  });

  test('query redirects the bare-ID recipe URL to the canonical slug', async () => {
    await expect(
      appSsrRenderer.query(makeRequest('http://localhost/recipe/recipe-uuid-1')),
    ).resolves.toEqual({
      redirectLocation: '/recipe/recipe-uuid-1/test-recipe',
      statusCode: 302,
    });
  });

  test('query reports 404 for a missing recipe', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes/:id/:slug', () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );

    await expect(
      appSsrRenderer.query(
        makeRequest('http://localhost/recipe/missing-id/any-slug'),
      ),
    ).resolves.toEqual({redirectLocation: null, statusCode: 404});
  });

  test('render streams the full document for the matched page', async () => {
    const html = await renderHtml(makeRequest('http://localhost/privacy'));

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    // No locale cookie or Accept-Language on this request, so the
    // negotiated locale is the default (#984).
    expect(html).toContain('<html lang="en-US">');
    expect(html).toContain('<title>Privacy Policy | Eciperay</title>');
    expect(html).toContain('Privacy Policy');
    expect(html).toContain('href="/assets/index-test.css"');
    expect(html).toContain('id="__ssr_state"');
    expect(html).toContain('src="/assets/index-test.js"');
  });

  test('render omits the router hydration script that breaks document hydration', async () => {
    const html = await renderHtml(makeRequest('http://localhost/privacy'));

    // The StaticRouterProvider hydration script renders inside the
    // document tree, where the client tree has no matching element:
    // hydrating the document mismatched on it and React threw #418
    // on every page (PR #1242's live e2e failure). The app's SSR
    // data travels in the __ssr_state element instead, so the
    // document must never carry the router's script.
    expect(html).not.toContain('__staticRouterHydrationData');
  });

  test('render serializes only a credential-free snapshot of the session', async () => {
    server.use(
      http.get('https://test.supabase.co/auth/v1/user', () =>
        HttpResponse.json({id: 'user-1', email: 'ssr@example.com'}),
      ),
    );
    const cookieSession = {
      access_token: 'ssr-access-token',
      expires_at: 1_900_000_000,
      expires_in: 3600,
      refresh_token: 'ssr-refresh-token',
      token_type: 'bearer',
      user: {id: 'user-1', email: 'ssr@example.com'},
    };
    const html = await renderHtml(
      makeRequest('http://localhost/privacy', {
        cookieHeader: `sb-test-auth-token=${encodeURIComponent(
          JSON.stringify(cookieSession),
        )}`,
      }),
    );

    // The snapshot carries who the viewer is and when the session
    // expires — and neither token ever reaches the document (#984).
    expect(html).toContain('"session":{"expiresAt":1900000000');
    expect(html).toContain('ssr@example.com');
    expect(html).not.toContain('ssr-access-token');
    expect(html).not.toContain('ssr-refresh-token');
  });

  // #1380: a signed-in landing render in a Web-Storage-free
  // environment (the real server) must finish its Suspense
  // boundary: the recently-viewed read's storage threw there, the
  // boundary failed on the server, and React switched it to client
  // rendering (production React error #419). renderHtml's onError
  // rethrows, so a boundary failure fails this test; the empty
  // server-resolved history must also stay out of the dehydrated
  // state so the client fetches its real history on hydration.
  test('render finishes the signed-in landing without Web Storage (#1380)', async () => {
    server.use(
      http.get('https://test.supabase.co/auth/v1/user', () =>
        HttpResponse.json({id: 'user-1', email: 'ssr@example.com'}),
      ),
    );
    const cookieSession = {
      access_token: 'ssr-access-token',
      expires_at: 1_900_000_000,
      expires_in: 3600,
      refresh_token: 'ssr-refresh-token',
      token_type: 'bearer',
      user: {id: 'user-1', email: 'ssr@example.com'},
    };
    vi.stubGlobal('localStorage', undefined);
    try {
      const html = await renderHtml(
        makeRequest('http://localhost/', {
          cookieHeader: `sb-test-auth-token=${encodeURIComponent(
            JSON.stringify(cookieSession),
          )}`,
        }),
      );

      expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
      expect(html).not.toContain('home-recently-viewed');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  // #1317: the signed-in landing's recently-viewed slice is
  // browser-local data the server can only resolve to an empty
  // list. When that read was a suspense query, the server rendered
  // the SETTLED empty section while the hydrating client — whose
  // cache deliberately excludes the query (#1380) — suspended and
  // rendered the loading fallback; the two HTML trees could never
  // match and React threw error #418 on `/`. The server document
  // must therefore present that slice in its loading state (never
  // the settled empty message), exactly as the client's first
  // render does.
  test('render keeps the signed-in landing recently-viewed slice in its loading state (#1317)', async () => {
    server.use(
      http.get('https://test.supabase.co/auth/v1/user', () =>
        HttpResponse.json({id: 'user-1', email: 'ssr@example.com'}),
      ),
    );
    const cookieSession = {
      access_token: 'ssr-access-token',
      expires_at: 1_900_000_000,
      expires_in: 3600,
      refresh_token: 'ssr-refresh-token',
      token_type: 'bearer',
      user: {id: 'user-1', email: 'ssr@example.com'},
    };
    vi.stubGlobal('localStorage', undefined);
    try {
      const html = await renderHtml(
        makeRequest('http://localhost/', {
          cookieHeader: `sb-test-auth-token=${encodeURIComponent(
            JSON.stringify(cookieSession),
          )}`,
        }),
      );

      expect(html).not.toContain('Nothing here yet');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test('render serves the recipe page with its data and head in the document', async () => {
    const request = makeRequest(
      'http://localhost/recipe/recipe-uuid-1/test-recipe',
    );

    await expect(appSsrRenderer.query(request)).resolves.toEqual({
      redirectLocation: null,
      statusCode: 200,
    });
    const html = await renderHtml(request);

    expect(html).toContain('Test Recipe');
    expect(html).toContain(
      '<link rel="canonical" href="http://localhost/recipe/recipe-uuid-1/test-recipe"/>',
    );
    expect(html).toContain('"@type":"Recipe"');
    // The loader's prefetch is in the dehydrated state the client
    // hydrates with — the recipe is not fetched twice.
    expect(html).toContain('publicRecipe');
  });

  test('render rejects for a redirecting request', async () => {
    await expect(
      appSsrRenderer.render(
        makeRequest('http://localhost/recipes/abc-123/some-slug'),
        {},
      ),
    ).rejects.toThrow('redirecting request');
  });

  test('a session cookie the auth server cannot validate still renders signed-out', async () => {
    // The auth server rejects the stale token: the SSR session
    // resolution treats the request as signed-out, not an error.
    server.use(
      http.get('https://test.supabase.co/auth/v1/user', () =>
        HttpResponse.json({message: 'invalid token'}, {status: 401}),
      ),
    );
    const sessionCookie = `sb-testproject-auth-token=${encodeURIComponent(
      JSON.stringify({access_token: 'stale-token', user: {id: 'user-1'}}),
    )}`;
    const request = makeRequest('http://localhost/privacy', {
      cookieHeader: sessionCookie,
    });

    await expect(appSsrRenderer.query(request)).resolves.toEqual({
      redirectLocation: null,
      statusCode: 200,
    });
    const html = await renderHtml(request);
    expect(html).toContain('"session":null');
  });
});
