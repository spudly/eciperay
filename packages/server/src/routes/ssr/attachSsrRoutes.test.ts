import {fileURLToPath} from 'node:url';

import {createElement} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import express from 'express';
import request from 'supertest';

import {
  resetSsrDocumentTemplateCache,
  type SsrDocumentTemplate,
  type SsrDocumentTemplateLoader,
} from '../../lib/ssrDocumentTemplate.js';

import {attachSsrRoutes, type AppSsrRenderer} from './attachSsrRoutes.js';

// #793: SSR streams inside the built SPA document; the fixture stands
// in for packages/web/dist/index.html.
process.env['SSR_DOCUMENT_TEMPLATE_PATH'] = fileURLToPath(
  new URL('../../test/fixtures/index.html', import.meta.url),
);
resetSsrDocumentTemplateCache();

const template: SsrDocumentTemplate = {
  head: '<html><body><div id="root">',
  tail: '</div></body></html>',
};
const loadTemplate: SsrDocumentTemplateLoader = () =>
  Promise.resolve(template);
const loadNoTemplate: SsrDocumentTemplateLoader = () =>
  Promise.resolve(null);

const fakeRenderer: AppSsrRenderer = {
  query: url => {
    if (url.includes('/recipes/')) {
      return Promise.resolve({
        redirectLocation: '/recipe/abc-123/some-slug',
        statusCode: 302,
      });
    }
    if (url.includes('/missing')) {
      return Promise.resolve({statusCode: 404});
    }
    return Promise.resolve({statusCode: 200});
  },
  render: (_url, options) =>
    Promise.resolve(
      renderToPipeableStream(createElement('h1', null, 'App page'), options),
    ),
};

const buildApp = (renderer?: AppSsrRenderer, loader = loadTemplate) => {
  const app = express();
  attachSsrRoutes(app, loader, renderer);
  app.use((_req, res) => {
    res.status(200).type('text/html').send('<html>SPA fallback</html>');
  });
  return app;
};

describe('attachSsrRoutes gate', () => {
  test('attaches nothing when SSR_PUBLIC_RECIPE is unset and no renderer is injected', async () => {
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
    expect(res.text).toContain('<div id="root">');
    expect(res.text).toContain('App page');
    expect(res.headers['cache-control']).toBe('public, max-age=60');
  });

  test('serves personalized requests as private, never shared-cached', async () => {
    const res = await request(buildApp(fakeRenderer))
      .get('/profile')
      .set('Cookie', 'session=abc');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.headers['vary']).toBe('Cookie');
  });

  test('passes the handler status through for unknown pages', async () => {
    const res = await request(buildApp(fakeRenderer)).get('/missing');

    expect(res.status).toBe(404);
    expect(res.text).toContain('App page');
  });

  test('answers redirect results from the handler without rendering', async () => {
    const res = await request(buildApp(fakeRenderer)).get(
      '/recipes/abc-123/some-slug',
    );

    expect(res.status).toBe(302);
    expect(res.headers['location']).toBe('/recipe/abc-123/some-slug');
  });

  test('falls through to the SPA when the document template is unavailable', async () => {
    const res = await request(buildApp(fakeRenderer, loadNoTemplate)).get(
      '/privacy',
    );

    expect(res.status).toBe(200);
    expect(res.text).toContain('SPA fallback');
  });

  test('ignores non-GET requests', async () => {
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
});

describe('attachSsrRoutes renderer loading', () => {
  const originalEnv = {...process.env};

  afterEach(() => {
    process.env = {...originalEnv};
  });

  test('loads the bundled app renderer named by SSR_RENDERER_BUNDLE_PATH', async () => {
    process.env['SSR_PUBLIC_RECIPE'] = '1';
    process.env['SSR_RENDERER_BUNDLE_PATH'] = fileURLToPath(
      new URL('../../test/fixtures/fakeSsrBundle.ts', import.meta.url),
    );
    const app = express();
    attachSsrRoutes(app);
    app.use((_req, res) => {
      res.status(200).type('text/html').send('<html>SPA fallback</html>');
    });

    const res = await request(app).get('/privacy');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Bundled app page');
  });

  test('the bundled renderer redirect result is answered as a redirect', async () => {
    process.env['SSR_PUBLIC_RECIPE'] = '1';
    process.env['SSR_RENDERER_BUNDLE_PATH'] = fileURLToPath(
      new URL('../../test/fixtures/fakeSsrBundle.ts', import.meta.url),
    );
    const app = express();
    attachSsrRoutes(app);
    app.use((_req, res) => {
      res.status(200).type('text/html').send('<html>SPA fallback</html>');
    });

    const res = await request(app).get('/recipes/abc-123/some-slug');

    expect(res.status).toBe(302);
    expect(res.headers['location']).toBe('/recipe/from-bundle');
  });
});
