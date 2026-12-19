import {fileURLToPath} from 'node:url';

import {createElement, Suspense} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import express from 'express';
import request from 'supertest';

import {
  resetSsrDocumentAssetsCache,
  type SsrDocumentAssets,
  type SsrDocumentAssetsLoader,
} from '../../lib/ssrDocumentAssets.js';

import {attachSsrRoutes, type AppSsrRenderer} from './attachSsrRoutes.js';

// The assets loader reads the built document at
// SSR_DOCUMENT_TEMPLATE_PATH when set; the fixture stands in for
// packages/web/dist/index.html.
process.env['SSR_DOCUMENT_TEMPLATE_PATH'] = fileURLToPath(
  new URL('../../test/fixtures/index.html', import.meta.url),
);
resetSsrDocumentAssetsCache();

const assets: SsrDocumentAssets = {
  scripts: ['/assets/index-test.js'],
  styles: [],
};
const loadAssets: SsrDocumentAssetsLoader = () => Promise.resolve(assets);
const loadNoAssets: SsrDocumentAssetsLoader = () => Promise.resolve(null);

const fakeRenderer: AppSsrRenderer = {
  query: request => {
    // The public recipe detail paths (/recipes/<id> and
    // /recipes/<id>/<slug>) canonical-redirect; the interactive
    // sub-paths the R4 cases exercise (/recipes/<id>/edit,
    // /versions/…, /tweak-ai, /cook) serve.
    const segments = new URL(request.url).pathname
      .split('/')
      .filter(Boolean);
    const lastSegment = segments[segments.length - 1] ?? '';
    const isInteractivePath =
      segments.includes('versions') ||
      ['cook', 'edit', 'tweak-ai'].includes(lastSegment);
    if (
      segments[0] === 'recipes' &&
      segments.length >= 2 &&
      !isInteractivePath
    ) {
      return Promise.resolve({
        redirectLocation: '/recipe/abc-123/some-slug',
        statusCode: 302,
      });
    }
    if (request.url.includes('/missing')) {
      return Promise.resolve({redirectLocation: null, statusCode: 404});
    }
    return Promise.resolve({redirectLocation: null, statusCode: 200});
  },
  render: (_request, options) =>
    Promise.resolve(
      renderToPipeableStream(createElement('h1', null, 'App page'), options),
    ),
};

const buildApp = (renderer?: AppSsrRenderer, loader = loadAssets) => {
  const app = express();
  attachSsrRoutes(app, loader, renderer);
  app.use((_req, res) => {
    res.status(200).type('text/html').send('<html>SPA fallback</html>');
  });
  return app;
};

describe('attachSsrRoutes gate', () => {
  test('attaches nothing when SSR_ENABLED is unset and no renderer is injected', async () => {
    const app = express();
    attachSsrRoutes(app);
    app.use((_req, res) => {
      res.status(200).type('text/html').send('<html>SPA fallback</html>');
    });

    const res = await request(app).get('/privacy');

    expect(res.status).toBe(200);
    expect(res.text).toContain('SPA fallback');
  });
});

describe('attachSsrRoutes unified handler', () => {
  test('renders any page through the injected app renderer', async () => {
    const res = await request(buildApp(fakeRenderer)).get('/privacy');

    expect(res.status).toBe(200);
    expect(res.text).toContain('App page');
    expect(res.headers['cache-control']).toBe('public, max-age=60');
    // Anonymous HTML still varies by credentials and locale: a
    // shared cache must not serve it to a credentialed or
    // differently-languaged request (#984).
    expect(res.headers['vary']).toBe('Accept-Language, Authorization, Cookie');
  });

  test('applies the cache policy to redirects too', async () => {
    const anonymous = await request(buildApp(fakeRenderer)).get(
      '/recipes/abc-123',
    );
    expect(anonymous.status).toBe(302);
    expect(anonymous.headers['cache-control']).toBe('public, max-age=60');
    // Express appends its own Accept to Vary on redirects (it
    // negotiates the redirect body); the policy fields lead.
    expect(anonymous.headers['vary']).toBe(
      'Accept-Language, Authorization, Cookie, Accept',
    );

    const credentialed = await request(buildApp(fakeRenderer))
      .get('/recipes/abc-123')
      .set('Cookie', 'sb-test-auth-token=abc');
    expect(credentialed.status).toBe(302);
    expect(credentialed.headers['cache-control']).toBe('private, no-store');
    expect(credentialed.headers['vary']).toBe(
      'Accept-Language, Authorization, Cookie, Accept',
    );
  });

  test('hands the renderer the request URL, cookie header, and document assets', async () => {
    const seen: Parameters<AppSsrRenderer['query']>[0][] = [];
    const spying: AppSsrRenderer = {
      query: request => {
        seen.push(request);
        return Promise.resolve({redirectLocation: null, statusCode: 200});
      },
      render: fakeRenderer.render,
    };

    await request(buildApp(spying))
      .get('/privacy')
      .set('Cookie', 'session=abc')
      .set('Accept-Language', 'en-XA,en;q=0.9');

    expect(seen).toHaveLength(1);
    expect(seen[0]?.url).toContain('/privacy');
    expect(seen[0]?.cookieHeader).toBe('session=abc');
    expect(seen[0]?.acceptLanguage).toBe('en-XA,en;q=0.9');
    expect(seen[0]?.apiOrigin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(seen[0]?.assets).toEqual(assets);
  });

  test('serves personalized requests as private, never shared-cached', async () => {
    const res = await request(buildApp(fakeRenderer))
      .get('/profile')
      .set('Cookie', 'session=abc');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.headers['vary']).toBe('Accept-Language, Authorization, Cookie');
  });

  // #984 R3: the signed-in read-mostly routes serve per-user data,
  // so each one's credentialed response must carry the policy —
  // verified per route here, where the policy is applied, rather
  // than re-implemented in the loaders.
  test.each([
    '/meals',
    '/meals/meal-1',
    '/meal-plans/plan-1',
    '/meal-plans/plan-1/shopping-list',
    '/profile',
    // #984 R4: the interactive and admin routes serve per-user
    // form/state data under the same policy.
    '/recipes/recipe-1/edit',
    '/recipes/recipe-1/versions/version-1/edit',
    '/recipes/recipe-1/tweak-ai',
    '/add',
    '/import/review/recipe-1',
    '/tags',
    '/admin',
    '/admin/data-quality',
    '/admin/users',
    '/recipes/recipe-1/cook',
    '/meals/meal-1/cook',
  ])('serves credentialed %s as private, no-store', async path => {
    const res = await request(buildApp(fakeRenderer))
      .get(path)
      .set('Cookie', 'session=abc');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.headers['vary']).toBe('Accept-Language, Authorization, Cookie');
  });

  test('passes the handler status through for unknown pages', async () => {
    const res = await request(buildApp(fakeRenderer)).get('/missing');

    expect(res.status).toBe(404);
    expect(res.text).toContain('App page');
  });

  test('answers HEAD through the same handler, with the GET status and no body', async () => {
    const res = await request(buildApp(fakeRenderer)).head('/missing');

    expect(res.status).toBe(404);
    // supertest leaves `text` unset for HEAD responses — there is
    // no body to parse — so an absent body is the empty-body proof.
    expect(res.text ?? '').toBe('');
  });

  test('answers redirect results from the handler without rendering', async () => {
    const res = await request(buildApp(fakeRenderer)).get(
      '/recipes/abc-123/some-slug',
    );

    expect(res.status).toBe(302);
    expect(res.headers['location']).toBe('/recipe/abc-123/some-slug');
  });

  test('answers a loud 500 when the built document is unavailable (#984 R5)', async () => {
    const res = await request(buildApp(fakeRenderer, loadNoAssets)).get(
      '/privacy',
    );

    expect(res.status).toBe(500);
    expect(res.text).toContain('Something went wrong');
    expect(res.text).not.toContain('SPA fallback');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  test('ignores non-GET/HEAD requests', async () => {
    const res = await request(buildApp(fakeRenderer)).post('/privacy');

    expect(res.status).toBe(200);
    expect(res.text).toContain('SPA fallback');
  });

  test('surfaces renderer failures to the error handler', async () => {
    const failing: AppSsrRenderer = {
      query: () => Promise.reject(new Error('boom')),
      render: fakeRenderer.render,
    };

    const res = await request(buildApp(failing)).get('/privacy');

    expect(res.status).toBe(500);
  });

  test('answers a shell render error with a plain 500', async () => {
    const Throwing = (): never => {
      throw new Error('render boom');
    };
    const shellFailing: AppSsrRenderer = {
      query: () => Promise.resolve({redirectLocation: null, statusCode: 200}),
      render: (_request, options) =>
        Promise.resolve(renderToPipeableStream(createElement(Throwing), options)),
    };

    const res = await request(buildApp(shellFailing)).get('/privacy');

    expect(res.status).toBe(500);
    expect(res.text).toContain('Something went wrong');
  });

  test('surfaces a rejected render to the error handler', async () => {
    const renderFailing: AppSsrRenderer = {
      query: () => Promise.resolve({redirectLocation: null, statusCode: 200}),
      render: () => Promise.reject(new Error('render unavailable')),
    };

    const res = await request(buildApp(renderFailing)).get('/privacy');

    expect(res.status).toBe(500);
  });

  test('completes the response when a suspended boundary fails after the shell', async () => {
    let rejectSuspended: ((error: Error) => void) | undefined;
    const suspended = new Promise<never>((_resolve, reject) => {
      rejectSuspended = reject;
    });
    // A well-behaved suspender: it throws the promise while it is
    // pending and the error itself once it has rejected. (Throwing
    // the rejected promise again on React's retry makes React loop
    // on it and the response never completes.)
    let failure: Error | undefined;
    const Lazy = (): never => {
      if (failure) {
        throw failure;
      }
      throw suspended;
    };
    const lateFailing: AppSsrRenderer = {
      query: () => Promise.resolve({redirectLocation: null, statusCode: 200}),
      render: (_request, options) =>
        Promise.resolve(
          renderToPipeableStream(
            createElement(
              Suspense,
              {fallback: createElement('p', null, 'Loading')},
              createElement(Lazy),
            ),
            {
              ...options,
              onShellReady() {
                options.onShellReady?.();
                // Fail the boundary only once the shell is out, so
                // the error lands after headers were sent.
                setTimeout(() => {
                  failure = new Error('late failure');
                  rejectSuspended?.(failure);
                }, 5);
              },
            },
          ),
        ),
    };

    const res = await request(buildApp(lateFailing)).get('/privacy');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Loading');
  });
});

describe('attachSsrRoutes renderer loading', () => {
  const originalEnv = {...process.env};

  afterEach(() => {
    process.env = {...originalEnv};
  });

  const buildBundleApp = () => {
    const app = express();
    attachSsrRoutes(app, loadAssets);
    app.use((_req, res) => {
      res.status(200).type('text/html').send('<html>SPA fallback</html>');
    });
    return app;
  };

  test('loads the bundled app renderer named by SSR_RENDERER_BUNDLE_PATH', async () => {
    process.env['SSR_ENABLED'] = '1';
    process.env['SSR_RENDERER_BUNDLE_PATH'] = fileURLToPath(
      new URL('../../test/fixtures/fakeSsrBundle.ts', import.meta.url),
    );

    const res = await request(buildBundleApp()).get('/privacy');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Bundled app page');
  });

  test('the bundled renderer redirect result is answered as a redirect', async () => {
    process.env['SSR_ENABLED'] = '1';
    process.env['SSR_RENDERER_BUNDLE_PATH'] = fileURLToPath(
      new URL('../../test/fixtures/fakeSsrBundle.ts', import.meta.url),
    );

    const res = await request(buildBundleApp()).get('/recipes/abc-123/some-slug');

    expect(res.status).toBe(302);
    expect(res.headers['location']).toBe('/recipe/from-bundle');
  });

  test('answers a loud 500 when the bundle cannot be loaded (#984 R5)', async () => {
    process.env['SSR_ENABLED'] = '1';
    process.env['SSR_RENDERER_BUNDLE_PATH'] = fileURLToPath(
      new URL('../../test/fixtures/no-such-bundle.mjs', import.meta.url),
    );

    const res = await request(buildBundleApp()).get('/privacy');

    expect(res.status).toBe(500);
    expect(res.text).toContain('Something went wrong');
    expect(res.text).not.toContain('SPA fallback');
  });

  test('answers a loud 500 when no bundle is configured (#984 R5)', async () => {
    process.env['SSR_ENABLED'] = '1';
    delete process.env['SSR_RENDERER_BUNDLE_PATH'];

    const res = await request(buildBundleApp()).get('/privacy');

    expect(res.status).toBe(500);
    expect(res.text).toContain('Something went wrong');
    expect(res.text).not.toContain('SPA fallback');
  });
});

describe('attachSsrRoutes request origins', () => {
  const originalEnv = {...process.env};

  afterEach(() => {
    process.env = {...originalEnv};
  });

  const spyingRenderer = () => {
    const seen: Parameters<AppSsrRenderer['query']>[0][] = [];
    const renderer: AppSsrRenderer = {
      query: request => {
        seen.push(request);
        return Promise.resolve({redirectLocation: null, statusCode: 200});
      },
      render: fakeRenderer.render,
    };
    return {renderer, seen};
  };

  test('the API origin is the loopback listener, never the request Host', async () => {
    process.env['PORT'] = '9999';
    delete process.env['SSR_API_ORIGIN'];
    const {renderer, seen} = spyingRenderer();

    await request(buildApp(renderer))
      .get('/privacy')
      .set('Host', 'evil.example');

    expect(seen[0]?.apiOrigin).toBe('http://127.0.0.1:9999');
  });

  test('SSR_API_ORIGIN overrides the API origin when configured', async () => {
    process.env['SSR_API_ORIGIN'] = 'http://api.internal:9000';
    const {renderer, seen} = spyingRenderer();

    await request(buildApp(renderer))
      .get('/privacy')
      .set('Host', 'evil.example');

    expect(seen[0]?.apiOrigin).toBe('http://api.internal:9000');
  });

  test('the document URL uses the configured public origin', async () => {
    process.env['WEB_APP_BASE_URL'] = 'https://www.example.com/';
    const {renderer, seen} = spyingRenderer();

    await request(buildApp(renderer))
      .get('/privacy')
      .set('Host', 'internal:8080');

    expect(seen[0]?.url).toBe('https://www.example.com/privacy');
  });

  test('the document URL uses the forwarded protocol behind HTTPS ingress', async () => {
    delete process.env['WEB_APP_BASE_URL'];
    const {renderer, seen} = spyingRenderer();

    await request(buildApp(renderer))
      .get('/privacy')
      .set('Host', 'www.example.com')
      .set('X-Forwarded-Proto', 'https');

    expect(seen[0]?.url).toBe('https://www.example.com/privacy');
  });

  test('the document URL falls back to the request protocol and host', async () => {
    delete process.env['WEB_APP_BASE_URL'];
    const {renderer, seen} = spyingRenderer();

    await request(buildApp(renderer))
      .get('/privacy')
      .set('Host', 'localhost:9999');

    expect(seen[0]?.url).toBe('http://localhost:9999/privacy');
  });
});

describe('attachSsrRoutes requestUrl header shapes (#1285 tranche 9)', () => {
  const buildShapedApp = (
    shape: (headers: Record<string, unknown>) => void,
    seen: string[],
  ) => {
    const app = express();
    app.use((req, _res, next) => {
      shape(req.headers as Record<string, unknown>);
      next();
    });
    const capturing: AppSsrRenderer = {
      query: (request) => {
        seen.push(request.url);
        return Promise.resolve({redirectLocation: null, statusCode: 200});
      },
      render: (_request, options) =>
        Promise.resolve(
          renderToPipeableStream(createElement('h1', null, 'App page'), options),
        ),
    };
    attachSsrRoutes(app, loadAssets, capturing);
    return app;
  };

  test('uses the first entry when x-forwarded-proto arrives as an array', async () => {
    const seen: string[] = [];
    const app = buildShapedApp((headers) => {
      headers['x-forwarded-proto'] = ['https', 'http'];
    }, seen);
    const res = await request(app).get('/privacy');
    expect(res.status).toBe(200);
    expect(seen[0]).toMatch(/^https:\/\//);
  });

  test('falls back to localhost when the request carries no Host header', async () => {
    const seen: string[] = [];
    const app = buildShapedApp((headers) => {
      delete headers['host'];
    }, seen);
    const res = await request(app).get('/privacy');
    expect(res.status).toBe(200);
    expect(seen[0]).toContain('://localhost/');
  });
});

describe('attachSsrRoutes unavailable guard (#1285 tranche 10)', () => {
  test('does not write a 500 when headers are already sent', async () => {
    type Handler = (
      req: unknown,
      res: unknown,
      next: (error?: unknown) => void,
    ) => void;
    let handler: Handler | undefined;
    const app = {
      use: (h: Handler) => {
        handler = h;
      },
    };
    attachSsrRoutes(app as never, loadNoAssets, fakeRenderer);
    const calls: string[] = [];
    const res = {
      headersSent: true,
      set: () => {
        calls.push('set');
      },
      status: () => {
        calls.push('status');
        return res;
      },
      type: () => {
        calls.push('type');
        return res;
      },
      send: () => {
        calls.push('send');
      },
    };
    const req = {method: 'GET', headers: {}, url: '/privacy'};
    handler?.(req, res, () => {
      calls.push('next');
    });
    // The handler floats its async run; let it settle.
    await new Promise(resolve => {
      setTimeout(resolve, 20);
    });
    expect(calls).toEqual([]);
  });
});
