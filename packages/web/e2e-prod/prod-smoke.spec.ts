import {expect, test} from '@playwright/test';

import {documentContractFailures, searchExpectedTitle, searchTerm} from './prod.js';

/**
 * Signed-out production smoke (issue #838): runs against the real
 * production deployment after a release, with no account. Read-only —
 * page reads and a public search query only.
 */
test.describe('production smoke, signed out', () => {
  test('GET /recipes returns a complete HTML document', async ({request}) => {
    const response = await request.get('/recipes');
    expect(response.status()).toBe(200);
    // The #793 contract: a full document (doctype, client script
    // bootstrap, app header), never a bare SSR fragment.
    expect(documentContractFailures(await response.text())).toEqual([]);
  });

  test('a search sanity query returns sane results', async ({request}) => {
    const response = await request.get(
      `/api/public/recipes?search=${encodeURIComponent(searchTerm)}`,
    );
    expect(response.status()).toBe(200);
    const results = (await response.json()) as {title?: unknown}[];
    // A healthy search index answers a known term with its known
    // recipes; an empty (or malformed) result set means search shipped
    // broken even though every page loads.
    expect(Array.isArray(results)).toBe(true);
    expect(results.length).toBeGreaterThan(0);
    if (searchExpectedTitle !== '') {
      expect(results.map(result => result.title)).toContain(
        searchExpectedTitle,
      );
    }
  });
});
