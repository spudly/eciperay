import {fileURLToPath} from 'node:url';

import {jest} from '@jest/globals';
import type {User} from '@supabase/supabase-js';
import type {PipeableStream} from 'react-dom/server';
import express from 'express';
import request from 'supertest';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {createMockQuery} from '../../test/mockQuery.js';

import type {RecipesStreamRenderer} from './serveRecipesPage.js';

const mockQuery = createMockQuery();

type AuthLookup =
  | {status: 'authenticated'; user: User}
  | {status: 'invalid'}
  | {status: 'unavailable'};

const mockLookupAuthUserFromCookie =
  jest.fn<() => Promise<AuthLookup>>();

jest.unstable_mockModule('../../lib/getAuthUser.js', () => ({
  lookupAuthUserFromCookie: mockLookupAuthUserFromCookie,
}));

const {attachSsrRoutes} = await import('./attachSsrRoutes.js');
const {resetSsrDocumentTemplateCache} = await import(
  '../../lib/ssrDocumentTemplate.js'
);

process.env['SSR_DOCUMENT_TEMPLATE_PATH'] = fileURLToPath(
  new URL('../../test/fixtures/index.html', import.meta.url),
);
resetSsrDocumentTemplateCache();

const titlesOf = (
  data: Parameters<RecipesStreamRenderer>[0],
): string[] => [
  ...(data.signedIn?.own.map(recipe => recipe.title) ?? []),
  ...(data.signedIn?.shared.map(recipe => recipe.title) ?? []),
  ...data.discovery.map(recipe => recipe.title),
];

const fakeRender: RecipesStreamRenderer = (data, options) => {
  queueMicrotask(() => options.onShellReady?.());
  return Promise.resolve({
    pipe(dest: NodeJS.WritableStream) {
      dest.end(`<main>${titlesOf(data).join(', ')}</main>`);
      return dest;
    },
  } as unknown as PipeableStream);
};

const fakeShellErrorRender: RecipesStreamRenderer = (_data, options) => {
  queueMicrotask(() => options.onShellError?.(new Error('render failed')));
  return Promise.resolve({
    pipe(dest: NodeJS.WritableStream) {
      return dest;
    },
  } as unknown as PipeableStream);
};

const fakeRejectingRender: RecipesStreamRenderer = () => {
  return Promise.reject(new Error('warm-up render failed'));
};

const fakeOnErrorRender: RecipesStreamRenderer = (data, options) => {
  queueMicrotask(() => {
    options.onError?.(new Error('render error'), {componentStack: ''});
    options.onShellReady?.();
  });
  return Promise.resolve({
    pipe(dest: NodeJS.WritableStream) {
      dest.end(`<main>${titlesOf(data).join(', ')}</main>`);
      return dest;
    },
  } as unknown as PipeableStream);
};

const buildApp = (render: RecipesStreamRenderer = fakeRender) => {
  const app = express();
  attachSsrRoutes(app, mockQuery, {recipes: render});
  app.use((_req, res) => {
    res.status(200).type('text/html').send('<html>SPA fallback</html>');
  });
  return app;
};

const mockPublicRecipesQueries = () => {
  mockQuery.mockResolvedValue(
    makeQueryResult([
      makeRecipeDetailRow({
        visibility: 'public',
        slug: 'pasta',
        user_id: 'owner-uuid',
      }),
    ]),
  );
};

const sessionCookie =
  'sb-testproject-auth-token=' +
  encodeURIComponent(JSON.stringify({access_token: 'tok-1'}));

describe('GET /recipes (SSR, #622, #793)', () => {
  beforeEach(() => {
    mockLookupAuthUserFromCookie.mockResolvedValue({status: 'invalid'});
  });

  test('streams a full document: doctype, template script tag, and the browse content, with a short public cache TTL', async () => {
    mockPublicRecipesQueries();

    const res = await request(buildApp()).get('/recipes');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.headers['cache-control']).toContain('max-age=60');
    expect(res.headers['location']).toBeUndefined();
    expect(res.text.startsWith('<!doctype html>')).toBe(true);
    expect(res.text).toContain(
      '<script type="module" src="/assets/index-test.js"></script>',
    );
    expect(res.text).toContain('<div id="root"><main>Test Recipe</main>');
    expect(res.text).toContain('</html>');
  });

  test('serves the Discover head config in the initial head (#961)', async () => {
    mockPublicRecipesQueries();

    const res = await request(buildApp()).get('/recipes');

    expect(res.status).toBe(200);
    const head = res.text.slice(0, res.text.indexOf('</head>'));
    expect(head).toContain('<title>Discover recipes | Eciperay</title>');
    expect(head).not.toContain('<title>Eciperay</title>');
    expect(head).toContain(
      '<meta name="description" content="Browse public recipes shared by the Eciperay community and find your next meal." />',
    );
    expect(head).toContain(
      '<meta property="og:title" content="Discover recipes | Eciperay" />',
    );
    expect(head).toContain(
      '<link rel="canonical" href="https://www.eciperay.com/recipes" />',
    );
  });

  test('renders an empty feed as the page empty state, not an error', async () => {
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(buildApp()).get('/recipes');

    expect(res.status).toBe(200);
    expect(res.text).toContain('<main></main>');
  });

  test('sends a non-cacheable 500 when the render shell fails', async () => {
    mockPublicRecipesQueries();

    const res = await request(buildApp(fakeShellErrorRender)).get('/recipes');

    expect(res.status).toBe(500);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['cache-control']).not.toContain('max-age=60');
  });

  test('marks the response no-store when the renderer rejects before returning a stream', async () => {
    mockPublicRecipesQueries();

    const res = await request(buildApp(fakeRejectingRender)).get('/recipes');

    expect(res.status).toBe(500);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['cache-control']).not.toContain('max-age=60');
  });

  test('an Authorization header no longer gates SSR (document navigations carry the session cookie instead)', async () => {
    mockPublicRecipesQueries();

    const res = await request(buildApp())
      .get('/recipes')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Test Recipe');
    expect(res.text).not.toContain('SPA fallback');
  });
});

describe('GET /recipes (SSR) signed-in personalization (#793)', () => {
  const user = {
    id: 'supabase-uid-1',
    email: 'cook@example.com',
  } as unknown as User;

  const mockSignedInQueries = () => {
    const publicRow = makeRecipeDetailRow({
      visibility: 'public',
      slug: 'pasta',
      user_id: 'owner-uuid',
      title: 'Public Dish',
    });
    const ownRow = makeRecipeDetailRow({
      visibility: 'private',
      slug: 'soup',
      user_id: 'local-user-1',
      title: 'My Dish',
    });
    const sharedRow = makeRecipeDetailRow({
      visibility: 'public',
      slug: 'salad',
      user_id: 'someone-else',
      title: 'Shared Dish',
    });
    mockQuery.mockImplementation(((sql: string) => {
      if (sql.includes('insert into users')) {
        return Promise.resolve(
          makeQueryResult([{id: 'local-user-1', is_admin: false}]),
        );
      }
      if (sql.includes('shared_via')) {
        return Promise.resolve(makeQueryResult([sharedRow]));
      }
      if (sql.includes('author_display_name')) {
        return Promise.resolve(makeQueryResult([publicRow]));
      }
      return Promise.resolve(makeQueryResult([ownRow]));
    }) as typeof mockQuery);
  };

  test('a valid session cookie renders own + shared + discovery with private, no-store caching', async () => {
    mockLookupAuthUserFromCookie.mockResolvedValue({
      status: 'authenticated',
      user,
    });
    mockSignedInQueries();

    const res = await request(buildApp())
      .get('/recipes')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.text).toContain('My Dish');
    expect(res.text).toContain('Shared Dish');
    expect(res.text).toContain('Public Dish');
    expect(res.headers['cache-control']).toContain('private');
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.headers['cache-control']).not.toContain('max-age=60');
    expect(res.headers['vary']).toContain('Cookie');
  });

  test('an invalid session cookie renders the anonymous page', async () => {
    mockLookupAuthUserFromCookie.mockResolvedValue({status: 'invalid'});
    mockPublicRecipesQueries();

    const res = await request(buildApp())
      .get('/recipes')
      .set('Cookie', 'sb-testproject-auth-token=garbage');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Test Recipe');
    expect(res.headers['cache-control']).toContain('max-age=60');
  });

  test('falls through to the SPA when the auth lookup is unavailable', async () => {
    mockLookupAuthUserFromCookie.mockResolvedValue({status: 'unavailable'});
    mockPublicRecipesQueries();

    const res = await request(buildApp())
      .get('/recipes')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.text).toContain('SPA fallback');
  });
});

describe('GET /recipes (SSR) render error reporting', () => {
  beforeEach(() => {
    mockLookupAuthUserFromCookie.mockResolvedValue({status: 'invalid'});
  });

  test('marks the response 500 + no-store when the renderer reports an error before the shell', async () => {
    mockPublicRecipesQueries();

    const res = await request(buildApp(fakeOnErrorRender)).get('/recipes');

    expect(res.status).toBe(500);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.text).toContain('Test Recipe');
  });
});

describe('serveRecipesPage template fall-through (#793)', () => {
  test('returns false (SPA fall-through) when the document template is unavailable', async () => {
    const {serveRecipesPage} = await import('./serveRecipesPage.js');
    const req = {headers: {}} as never;
    const res = {} as never;

    await expect(
      serveRecipesPage(req, res, mockQuery, fakeRender, async () => null),
    ).resolves.toBe(false);
    expect(mockLookupAuthUserFromCookie).not.toHaveBeenCalled();
  });
});
