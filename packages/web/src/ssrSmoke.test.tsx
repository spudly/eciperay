import {Writable} from 'node:stream';

import {http, HttpResponse} from 'msw';
import type {PipeableStream} from 'react-dom/server';
import type {RouteObject} from 'react-router-dom';

import type {AppSsrRequest} from './lib/ssrContract.js';
import {routes} from './routes/router.js';
import {appSsrRenderer} from './ssrEntry.js';
import {makeMealPlanSummary, makeMealSummary} from './test/fixtures/meal.js';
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

// The signed-in variant's session cookie: the same fixture the
// ssrEntry suite uses — a Supabase-shaped session whose user the
// auth endpoint below validates as user-1 (the MSW test user, an
// admin, so the admin routes render their pages too).
const sessionCookie = `sb-test-auth-token=${encodeURIComponent(
  JSON.stringify({
    access_token: 'ssr-access-token',
    expires_at: 1_900_000_000,
    expires_in: 3600,
    refresh_token: 'ssr-refresh-token',
    token_type: 'bearer',
    user: {id: 'user-1', email: 'ssr@example.com'},
  }),
)}`;

// Registered per test (the shared setup resets handlers after each
// test): without it the SSR session resolution's auth check has no
// endpoint to validate against and every signed-in case would
// render as signed-out.
beforeEach(() => {
  server.use(
    http.get('https://test.supabase.co/auth/v1/user', () =>
      HttpResponse.json({id: 'user-1', email: 'ssr@example.com'}),
    ),
  );
});

type PageCase = {
  path: string;
  /**
   * The exact <title> the served document must carry, or null when
   * the variant renders no page head (see the per-group comments).
   */
  anonTitle: string | null;
  signedTitle: string | null;
};

// Public pages: both variants render the page and its head. The
// signed-in /login and /signup render a <Navigate> home (the viewer
// is already signed in), which is a no-op in a static router — the
// document is the shell-less empty page the client then redirects
// from, so no title is asserted for those two signed-in cases.
const publicCases: PageCase[] = [
  {
    path: '/',
    anonTitle:
      'Eciperay — Every recipe you love, in one place — ready when you are',
    signedTitle: 'Eciperay',
  },
  {path: '/login', anonTitle: 'Sign in | Eciperay', signedTitle: null},
  {path: '/signup', anonTitle: 'Sign up | Eciperay', signedTitle: null},
  {
    path: '/forgot-password',
    anonTitle: 'Forgot password | Eciperay',
    signedTitle: 'Forgot password | Eciperay',
  },
  {
    // Anonymous viewers are <Navigate>d to /login (the page needs
    // the recovery session), so only the signed-in variant renders
    // the form and its head.
    path: '/reset-password',
    anonTitle: null,
    signedTitle: 'Reset password | Eciperay',
  },
  {path: '/pay', anonTitle: 'Pay | Eciperay', signedTitle: 'Pay | Eciperay'},
  {
    path: '/privacy',
    anonTitle: 'Privacy Policy | Eciperay',
    signedTitle: 'Privacy Policy | Eciperay',
  },
  {
    path: '/privacy/consent',
    anonTitle: 'Consent Preferences | Eciperay',
    signedTitle: 'Consent Preferences | Eciperay',
  },
  {
    path: '/terms',
    anonTitle: 'Terms of Service | Eciperay',
    signedTitle: 'Terms of Service | Eciperay',
  },
  {
    path: '/recipes',
    anonTitle: 'Discover recipes | Eciperay',
    signedTitle: 'Eciperay',
  },
  {
    path: '/recipe/recipe-uuid-1/test-recipe',
    anonTitle: 'Test Recipe | Eciperay',
    signedTitle: 'Test Recipe | Eciperay',
  },
];

// R4 routes (#984): the interactive and admin routes — like the
// R3 routes below, their loaders answer a session-less request
// with a handler-level redirect, and the signed-in variant renders
// the page inside the app shell, whose authenticated head supplies
// the generic title. Asserted in the R4 block below, not in the
// generic loops.
const r4Cases: PageCase[] = [
  '/meals/new',
  '/meals/meal-1/edit',
  '/meal-plans/new',
  '/meal-plans/plan-1/edit',
  '/recipes/recipe-uuid-1/edit',
  '/recipes/recipe-uuid-1/versions/version-1/edit',
  '/recipes/recipe-uuid-1/tweak-ai',
  '/add',
  '/add/manual',
  '/add/url',
  '/add/image',
  '/add/text',
  '/add/ai',
  '/import/review/recipe-uuid-1',
  '/admin',
  '/tags',
  '/admin/data-quality',
  '/admin/users',
].map(path => ({path, anonTitle: null, signedTitle: 'Eciperay'}));

// In-shell redirects: the signed-in variant renders the shell (and
// its head) around a <Navigate>, a no-op in a static router; the
// anonymous variant is AuthGuard's empty document, like the other
// authenticated routes.
const shellRedirectCases: PageCase[] = [
  {path: '/meal-plans', anonTitle: null, signedTitle: 'Eciperay'},
  {path: '/shared-with-me', anonTitle: null, signedTitle: 'Eciperay'},
];

// Cook mode renders outside the app shell; R4 (#984) gives it
// shell + head only (the authenticated head, no data prefetch), so
// the signed-in cases assert the generic title and rendered
// content, and a session-less request gets the handler's login
// redirect from the shell-only loader — asserted in the R4 block.
const cookCases: PageCase[] = [
  {path: '/recipes/recipe-uuid-1/cook', anonTitle: null, signedTitle: 'Eciperay'},
  {path: '/meals/meal-1/cook', anonTitle: null, signedTitle: 'Eciperay'},
];

// R3 routes (#984): the signed-in variant serves the settled page
// (its loader prefetched the data), and the anonymous variant is
// answered by the handler with a redirect to /login — asserted in
// the R3 block below, not in the generic loops.
const r3Cases: PageCase[] = [
  '/meals',
  '/meals/meal-1',
  '/meal-plans/plan-1',
  '/meal-plans/plan-1/shopping-list',
  '/profile',
].map(path => ({path, anonTitle: null, signedTitle: 'Eciperay'}));

const allCases = [
  ...publicCases,
  ...r4Cases,
  ...shellRedirectCases,
  ...cookCases,
  ...r3Cases,
];

const expectDocument = (
  html: string,
  title: string | null,
): void => {
  expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
  // The root route's error page, never React Router's raw default
  // error screen.
  expect(html).not.toContain('Unexpected Application Error');
  if (title !== null) {
    expect(html).toContain(`<title>${title}</title>`);
  }
};

describe('SSR route smoke coverage (#984 R1)', () => {
  for (const pageCase of [...publicCases, ...shellRedirectCases]) {
    test(`anonymous ${pageCase.path} serves its document`, async () => {
      const request = makeRequest(`http://localhost${pageCase.path}`);

      await expect(appSsrRenderer.query(request)).resolves.toEqual({
        redirectLocation: null,
        statusCode: 200,
      });
      const html = await renderHtml(request);
      expectDocument(html, pageCase.anonTitle);
      if (pageCase.anonTitle === null) {
        // No page rendered for this variant (guard or redirect):
        // the document must not carry any page's head either.
        expect(html).not.toContain('<title>');
      }
    });

    test(`signed-in ${pageCase.path} serves its document`, async () => {
      const request = makeRequest(`http://localhost${pageCase.path}`, {
        cookieHeader: sessionCookie,
      });

      await expect(appSsrRenderer.query(request)).resolves.toEqual({
        redirectLocation: null,
        statusCode: 200,
      });
      const html = await renderHtml(request);
      expectDocument(html, pageCase.signedTitle);
    });
  }

  for (const pageCase of cookCases) {
    test(`signed-in ${pageCase.path} renders the cooking surface`, async () => {
      const html = await renderHtml(
        makeRequest(`http://localhost${pageCase.path}`, {
          cookieHeader: sessionCookie,
        }),
      );

      // The root element carries the rendered page (here, the
      // cooking surface's loading skeleton — its data has no loader
      // until R4), not the empty document an AuthGuard stop
      // produces, whose root element is empty.
      const rootStart = html.indexOf('<div id="root">');
      const rootEnd = html.indexOf('</div><script', rootStart);
      expect(rootEnd - rootStart).toBeGreaterThan(500);
    });
  }

  // R2 (#984): the browse and landing loaders prefetch the pages'
  // data, so the served documents carry the settled rows, not the
  // loading states the R1 smoke cases rendered.
  test('anonymous /recipes serves the public browse rows', async () => {
    const html = await renderHtml(makeRequest('http://localhost/recipes'));

    expect(html).toContain('Shared Pasta');
  });

  test('signed-in /recipes serves own, shared and discovery rows', async () => {
    const html = await renderHtml(
      makeRequest('http://localhost/recipes', {cookieHeader: sessionCookie}),
    );

    expect(html).toContain('Test Recipe');
    expect(html).toContain('Shared Pasta');
  });

  test('anonymous / serves the public recipe rail rows', async () => {
    const html = await renderHtml(makeRequest('http://localhost/'));

    expect(html).toContain('Shared Pasta');
  });

  test('signed-in / serves the public recipe rail rows', async () => {
    const html = await renderHtml(
      makeRequest('http://localhost/', {cookieHeader: sessionCookie}),
    );

    expect(html).toContain('Shared Pasta');
  });

  // R3 (#984): the signed-in read-mostly loaders prefetch their
  // routes' data, so the served documents carry the settled rows,
  // not the loading states; and a session-less request to each is
  // answered by the handler with the login redirect — a redirect
  // response from query(), not a document client JS would have to
  // navigate from. (The credentialed response's `private, no-store`
  // header is asserted per route in the server's attachSsrRoutes
  // suite, where the cache policy lives.)
  for (const pageCase of r3Cases) {
    test(`anonymous ${pageCase.path} is redirected to /login by the handler`, async () => {
      await expect(
        appSsrRenderer.query(makeRequest(`http://localhost${pageCase.path}`)),
      ).resolves.toEqual({redirectLocation: '/login', statusCode: 302});
    });

    test(`signed-in ${pageCase.path} serves its document`, async () => {
      const request = makeRequest(`http://localhost${pageCase.path}`, {
        cookieHeader: sessionCookie,
      });

      await expect(appSsrRenderer.query(request)).resolves.toEqual({
        redirectLocation: null,
        statusCode: 200,
      });
      const html = await renderHtml(request);
      expectDocument(html, pageCase.signedTitle);
    });
  }

  test('signed-in /meals serves the meal and plan rows', async () => {
    server.use(
      http.get('http://localhost:8080/api/meals', () =>
        HttpResponse.json([makeMealSummary()]),
      ),
      http.get('http://localhost:8080/api/meal-plans', () =>
        HttpResponse.json([makeMealPlanSummary()]),
      ),
    );
    const html = await renderHtml(
      makeRequest('http://localhost/meals', {cookieHeader: sessionCookie}),
    );

    expect(html).toContain('Sunday Dinner');
  });

  test('signed-in /meals/meal-1 serves the meal detail', async () => {
    const html = await renderHtml(
      makeRequest('http://localhost/meals/meal-1', {
        cookieHeader: sessionCookie,
      }),
    );

    expect(html).toContain('Sunday Dinner');
  });

  test('signed-in /meal-plans/plan-1 serves the plan detail', async () => {
    const html = await renderHtml(
      makeRequest('http://localhost/meal-plans/plan-1', {
        cookieHeader: sessionCookie,
      }),
    );

    expect(html).toContain('This week');
  });

  test('signed-in /meal-plans/plan-1/shopping-list serves the list lines', async () => {
    const html = await renderHtml(
      makeRequest('http://localhost/meal-plans/plan-1/shopping-list', {
        cookieHeader: sessionCookie,
      }),
    );

    expect(html).toContain('Flour');
  });

  test('signed-in /profile serves the settled profile', async () => {
    const html = await renderHtml(
      makeRequest('http://localhost/profile', {cookieHeader: sessionCookie}),
    );

    // The author-display settings the loader prefetched, rendered
    // into the section's form — not its loading state.
    expect(html).toContain('Test User');
  });

  // R4 (#984): the interactive and admin routes' loaders run the
  // signed-in gate, so a session-less request to each is answered
  // by the handler with the login redirect, and the signed-in
  // variant serves its document with the shell's head. The cook
  // routes join them here: their shell-only loaders give them the
  // same redirect, and R4's head gives the signed-in document the
  // generic title this block asserts.
  for (const pageCase of [...r4Cases, ...cookCases]) {
    test(`anonymous ${pageCase.path} is redirected to /login by the handler`, async () => {
      await expect(
        appSsrRenderer.query(makeRequest(`http://localhost${pageCase.path}`)),
      ).resolves.toEqual({redirectLocation: '/login', statusCode: 302});
    });

    test(`signed-in ${pageCase.path} serves its document`, async () => {
      const request = makeRequest(`http://localhost${pageCase.path}`, {
        cookieHeader: sessionCookie,
      });

      await expect(appSsrRenderer.query(request)).resolves.toEqual({
        redirectLocation: null,
        statusCode: 200,
      });
      const html = await renderHtml(request);
      expectDocument(html, pageCase.signedTitle);
    });
  }

  test('signed-in /recipes/recipe-uuid-1/edit serves the settled edit form', async () => {
    const html = await renderHtml(
      makeRequest('http://localhost/recipes/recipe-uuid-1/edit', {
        cookieHeader: sessionCookie,
      }),
    );

    // The recipe the loader prefetched, rendered into the form —
    // not the page's loading state.
    expect(html).toContain('Test Recipe');
  });

  test('signed-in /tags serves the settled tags list', async () => {
    const html = await renderHtml(
      makeRequest('http://localhost/tags', {cookieHeader: sessionCookie}),
    );

    expect(html).toContain('Dinner');
  });

  test('the app recipe path redirects for a signed-in viewer too', async () => {
    await expect(
      appSsrRenderer.query(
        makeRequest('http://localhost/recipes/abc-123/some-slug', {
          cookieHeader: sessionCookie,
        }),
      ),
    ).resolves.toEqual({
      redirectLocation: '/recipe/abc-123/some-slug',
      statusCode: 302,
    });
  });

  test('an unknown path serves the 404 error page with its head', async () => {
    const request = makeRequest('http://localhost/no-such-route');

    await expect(appSsrRenderer.query(request)).resolves.toEqual({
      redirectLocation: null,
      statusCode: 404,
    });
    const html = await renderHtml(request);
    expectDocument(html, 'Page not found | Eciperay');
  });

  // The coverage guarantee: every concrete route in the shared tree
  // appears in the case tables above (or in the redirect/404 cases),
  // so a route added without smoke coverage fails this test.
  test('every route in the tree has a smoke case', () => {
    const flatten = (tree: RouteObject[]): RouteObject[] =>
      tree.flatMap(route => [route, ...flatten(route.children ?? [])]);
    const samplePath = (pattern: string): string =>
      pattern
        .replace(':recipeId', 'recipe-uuid-1')
        .replace(':id', 'recipe-uuid-1')
        .replace(':mealId', 'meal-1')
        .replace(':planId', 'plan-1')
        .replace(':versionId', 'version-1')
        .replace('/:slug?', '/test-recipe');
    const covered = new Set([
      ...allCases.map(pageCase => pageCase.path),
      // The redirect-only app recipe path: covered by the redirect
      // cases here and in the ssrEntry suite.
      '/recipes/recipe-uuid-1/test-recipe',
    ]);

    const uncovered = flatten(routes)
      .map(route => route.path)
      .filter((path): path is string => path !== undefined)
      .map(samplePath)
      .filter(path => !covered.has(path));

    expect(uncovered).toEqual([]);
  });
});
