import {fileURLToPath} from 'node:url';

import type {PipeableStream} from 'react-dom/server';
import express from 'express';
import request from 'supertest';

import {resetSsrDocumentTemplateCache} from '../../lib/ssrDocumentTemplate.js';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {createMockQuery} from '../../test/mockQuery.js';

import {attachSsrRoutes} from './attachSsrRoutes.js';
import type {PublicRecipeStreamRenderer} from './servePublicRecipePage.js';

const mockQuery = createMockQuery();

// #793: SSR streams inside the built SPA document; the fixture stands
// in for packages/web/dist/index.html.
process.env['SSR_DOCUMENT_TEMPLATE_PATH'] = fileURLToPath(
  new URL('../../test/fixtures/index.html', import.meta.url),
);
resetSsrDocumentTemplateCache();

const fakeRender: PublicRecipeStreamRenderer = (body, options) => {
  // Mirror react-dom/server: onShellReady fires after render returns,
  // and the handler pipes the stream into the response from there.
  queueMicrotask(() => options.onShellReady?.());
  return Promise.resolve({
    pipe(dest: NodeJS.WritableStream) {
      dest.end(`<html><body>${body.recipe.title}</body></html>`);
      return dest;
    },
  } as unknown as PipeableStream);
};

const fakeShellErrorRender: PublicRecipeStreamRenderer = (
  _body,
  options,
) => {
  queueMicrotask(() => options.onShellError?.(new Error('render failed')));
  return Promise.resolve({
    pipe(dest: NodeJS.WritableStream) {
      return dest;
    },
  } as unknown as PipeableStream);
};

const fakeRejectingRender: PublicRecipeStreamRenderer = () => {
  return Promise.reject( new Error('warm-up render failed'));
};

const fakeOnErrorRender: PublicRecipeStreamRenderer = (body, options) => {
  // Mirror a render error reported before the shell is ready: onError
  // fires first (the handler marks the response 500 + no-store), then the
  // recovered shell streams.
  queueMicrotask(() => {
    options.onError?.(new Error('render error'), {componentStack: ''});
    options.onShellReady?.();
  });
  return Promise.resolve({
    pipe(dest: NodeJS.WritableStream) {
      dest.end(`<html><body>${body.recipe.title}</body></html>`);
      return dest;
    },
  } as unknown as PipeableStream);
};

const buildApp = (render: PublicRecipeStreamRenderer = fakeRender) => {
  const app = express();
  attachSsrRoutes(app, mockQuery, render);
  app.use((_req, res) => {
    res.status(200).type('text/html').send('<html>SPA fallback</html>');
  });
  return app;
};

const mockPublicRecipeQueries = (
  row = makeRecipeDetailRow({
    visibility: 'public',
    slug: 'pasta',
    user_id: 'owner-uuid',
  }),
) => {
  mockQuery.mockImplementation(((sql: string) => {
    if (sql.includes('recipe_ratings rr')) {
      return Promise.resolve(makeQueryResult([]));
    }
    return Promise.resolve(makeQueryResult([row]));
  }) as typeof mockQuery);
};

describe('GET /recipe/:id/:slug (SSR)', () => {
  test('streams SSR HTML with a short public cache TTL for a public recipe', async () => {
    mockPublicRecipeQueries();

    const res = await request(buildApp()).get('/recipe/11111111-1111-4111-8111-111111111111/pasta');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.headers['cache-control']).toContain('max-age=60');
    expect(res.text).toContain('Test Recipe');
  });

  test('streams a full document with the template script tag (#793)', async () => {
    mockPublicRecipeQueries();

    const res = await request(buildApp()).get('/recipe/11111111-1111-4111-8111-111111111111/pasta');

    expect(res.status).toBe(200);
    expect(res.text.startsWith('<!doctype html>')).toBe(true);
    expect(res.text).toContain(
      '<script type="module" src="/assets/index-test.js"></script>',
    );
    expect(res.text).toContain('<div id="root">');
    expect(res.text).toContain('Test Recipe');
  });

  test('serves the recipe head config and Recipe JSON-LD in the initial head (#961)', async () => {
    mockPublicRecipeQueries(
      makeRecipeDetailRow({
        id: '11111111-1111-4111-8111-111111111111',
        visibility: 'public',
        slug: 'pasta',
        user_id: 'owner-uuid',
        image_url: 'https://cdn.example/pasta.jpg',
      }),
    );

    const res = await request(buildApp()).get(
      '/recipe/11111111-1111-4111-8111-111111111111/pasta',
    );

    expect(res.status).toBe(200);
    const head = res.text.slice(0, res.text.indexOf('</head>'));
    expect(head).toContain('<title>Test Recipe | Eciperay</title>');
    expect(head).not.toContain('<title>Eciperay</title>');
    expect(head).toContain(
      '<meta name="description" content="A test recipe" />',
    );
    expect(head).toContain(
      '<meta property="og:title" content="Test Recipe | Eciperay" />',
    );
    expect(head).toContain(
      '<meta property="og:description" content="A test recipe" />',
    );
    expect(head).toContain(
      '<meta property="og:image" content="https://cdn.example/pasta.jpg" />',
    );
    expect(head).toContain('<meta property="og:type" content="article" />');
    expect(head).toContain(
      '<meta name="twitter:card" content="summary_large_image" />',
    );
    expect(head).toContain(
      '<link rel="canonical" href="https://www.eciperay.com/recipe/11111111-1111-4111-8111-111111111111/pasta" />',
    );
    expect(head).toContain('<script type="application/ld+json">');
    expect(head).toContain('"@type":"Recipe"');
    expect(head).toContain('"name":"Test Recipe"');
  });

  test('omits og:image from the head when the recipe has no image (#961)', async () => {
    mockPublicRecipeQueries();

    const res = await request(buildApp()).get(
      '/recipe/11111111-1111-4111-8111-111111111111/pasta',
    );

    expect(res.status).toBe(200);
    const head = res.text.slice(0, res.text.indexOf('</head>'));
    expect(head).toContain('<title>Test Recipe | Eciperay</title>');
    expect(head).not.toContain('og:image');
    expect(head).toContain(
      '<meta name="twitter:card" content="summary" />',
    );
  });

  test('streams SSR HTML when the slug is omitted (slug is optional)', async () => {
    mockPublicRecipeQueries();

    const res = await request(buildApp()).get('/recipe/11111111-1111-4111-8111-111111111111');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('Test Recipe');
  });

  test('redirects a slug mismatch to the canonical slug', async () => {
    mockPublicRecipeQueries();

    const res = await request(buildApp()).get('/recipe/11111111-1111-4111-8111-111111111111/wrong');

    expect(res.status).toBe(301);
    expect(res.headers['location']).toBe('/recipe/11111111-1111-4111-8111-111111111111/pasta');
  });

  test('returns a real 404 for a missing recipe', async () => {
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(buildApp()).get('/recipe/missing/pasta');

    expect(res.status).toBe(404);
    expect(res.text).toContain('Recipe not found');
  });

  test('returns a real 404 for a non-public recipe', async () => {
    mockPublicRecipeQueries(
      makeRecipeDetailRow({
        visibility: 'private',
        slug: 'pasta',
        user_id: 'owner-uuid',
      }),
    );

    const res = await request(buildApp()).get('/recipe/11111111-1111-4111-8111-111111111111/pasta');

    expect(res.status).toBe(404);
  });

  test('sends a non-cacheable 500 when the render shell fails', async () => {
    mockPublicRecipeQueries();

    const res = await request(buildApp(fakeShellErrorRender)).get(
      '/recipe/11111111-1111-4111-8111-111111111111/pasta',
    );

    expect(res.status).toBe(500);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['cache-control']).not.toContain('max-age=60');
  });

  test('marks the response 500 + no-store when onError fires before headers are sent', async () => {
    mockPublicRecipeQueries();

    const res = await request(buildApp(fakeOnErrorRender)).get(
      '/recipe/11111111-1111-4111-8111-111111111111/pasta',
    );

    expect(res.status).toBe(500);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['cache-control']).not.toContain('max-age=60');
  });

  test('marks the response no-store when the renderer rejects before returning a stream', async () => {
    mockPublicRecipeQueries();

    const res = await request(buildApp(fakeRejectingRender)).get(
      '/recipe/11111111-1111-4111-8111-111111111111/pasta',
    );

    expect(res.status).toBe(500);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['cache-control']).not.toContain('max-age=60');
  });

  test('falls through to the SPA when an Authorization header is present', async () => {
    mockPublicRecipeQueries();

    const res = await request(buildApp())
      .get('/recipe/11111111-1111-4111-8111-111111111111/pasta')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.text).toContain('SPA fallback');
  });
});

describe('GET /recipe/:id/:slug (SSR) share-token fallthrough', () => {
  test('falls through to the SPA when the request carries a share token', async () => {
    const res = await request(buildApp()).get(
      '/recipe/11111111-1111-4111-8111-111111111111/pasta?t=share-token',
    );

    expect(res.status).toBe(200);
    expect(res.text).toContain('SPA fallback');
    expect(mockQuery).not.toHaveBeenCalled();
  });
});

describe('servePublicRecipePage template fall-through (#793)', () => {
  test('returns false (SPA fall-through) when the document template is unavailable', async () => {
    const {servePublicRecipePage} = await import('./servePublicRecipePage.js');
    mockPublicRecipeQueries();
    const req = {
      headers: {},
      params: {id: '11111111-1111-4111-8111-111111111111', slug: 'pasta'},
      query: {},
    } as never;
    const res = {} as never;

    await expect(
      servePublicRecipePage(req, res, mockQuery, fakeRender, async () => null),
    ).resolves.toBe(false);
  });
});
