import {expect, test, type APIRequestContext} from '@playwright/test';

/**
 * Critical signed-out paths against the production-like server (issue
 * #839). Read-only by construction: every test only GETs pages and uses
 * the header search — no sign-in, no account creation, no data writes —
 * because the default target is a deployed app on the shared QA dataset.
 *
 * The document-contract test reads the RAW response body on purpose:
 * #793's failure (a bare fragment with no doctype and no client script)
 * is invisible to browser-level assertions, because a browser happily
 * renders a fragment. Only the bytes on the wire show whether the SSR
 * route served the full document the client bundle boots from.
 */

const RECIPES_PATH = '/recipes';

/** Fetch a page's raw HTML, asserting the response is a successful page. */
const fetchHtml = async (
  request: APIRequestContext,
  path: string,
): Promise<string> => {
  const response = await request.get(path);
  expect(response.status(), `GET ${path} status`).toBe(200);
  expect(response.headers()['content-type'] ?? '').toContain('text/html');
  return response.text();
};

/**
 * The full-document contract the SPA document guarantees (see the
 * server's ssrDocumentTemplate): doctype first, the root element the
 * bundle mounts into, and the module script that loads the bundle.
 */
const expectFullDocument = (html: string, path: string): void => {
  expect(
    html.trimStart().toLowerCase().startsWith('<!doctype html>'),
    `${path} starts with a doctype`,
  ).toBe(true);
  expect(html, `${path} has an <html> element`).toContain('<html');
  expect(html, `${path} has the client root element`).toContain(
    '<div id="root">',
  );
  expect(
    /<script[^>]+type="module"[^>]+src="[^"]+\.js"/.test(html),
    `${path} loads the client bundle via a module script`,
  ).toBe(true);
};

/** The first public recipe permalink (/recipe/<id>/<slug>) in the SSR HTML. */
const firstPublicRecipePath = (recipesHtml: string): string | null =>
  recipesHtml.match(/href="(\/recipe\/[^"]+)"/)?.[1] ?? null;

test.describe('production-like, signed out', () => {
  test('GET /recipes serves the full SSR document, not a fragment', async ({
    request,
  }) => {
    const html = await fetchHtml(request, RECIPES_PATH);

    expectFullDocument(html, RECIPES_PATH);
    // The header is part of the SSR HTML (brand + the one search field),
    // and the page content is server-rendered inside the root — an empty
    // root awaiting hydration would pass the document checks above while
    // still being the #793-class failure for crawlers and first paint.
    expect(html, 'SSR header carries the search field').toContain(
      'Search recipes',
    );
    expect(html, 'SSR header carries the brand').toContain('Eciperay');
    expect(html, 'recipes content is server-rendered').toContain(
      'Discover recipes',
    );
  });

  test('the recipes list renders in the browser with its header', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));

    await page.goto(RECIPES_PATH);

    await expect(
      page.getByRole('heading', {name: 'Discover recipes'}),
    ).toBeVisible({timeout: 15_000});
    await expect(
      page.getByRole('textbox', {name: 'Search recipes'}),
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('a public recipe page serves the full document and renders', async ({
    page,
    request,
  }) => {
    const recipesHtml = await fetchHtml(request, RECIPES_PATH);
    const recipePath = firstPublicRecipePath(recipesHtml);
    expect(
      recipePath,
      'the target lists at least one public recipe to visit',
    ).toBeTruthy();

    const html = await fetchHtml(request, recipePath as string);
    expectFullDocument(html, recipePath as string);

    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(String(error)));
    await page.goto(recipePath as string);
    await expect(page.locator('h1').first()).toBeVisible({timeout: 15_000});
    expect(pageErrors).toEqual([]);
  });

  test('header search finds a public recipe by its title', async ({
    page,
    request,
  }) => {
    // The target's data is not a fixture: derive the query from a real
    // public recipe's own page title, so the search has a known hit
    // whatever the dataset currently holds.
    const recipesHtml = await fetchHtml(request, RECIPES_PATH);
    const recipePath = firstPublicRecipePath(recipesHtml);
    expect(
      recipePath,
      'the target lists at least one public recipe to search for',
    ).toBeTruthy();
    await page.goto(recipePath as string);
    const title = (await page.locator('h1').first().innerText()).trim();
    expect(title, 'the public recipe page shows its title').toBeTruthy();

    await page.goto(RECIPES_PATH);
    const search = page.getByRole('textbox', {name: 'Search recipes'});
    await search.fill(title);
    await search.press('Enter');

    await expect(page).toHaveURL(/[?&]q=/);
    await expect(page.getByText(title).first()).toBeVisible({
      timeout: 15_000,
    });
  });
});
