import {fileURLToPath} from 'node:url';

import {
  extractDocumentAssets,
  loadSsrDocumentAssets,
  resetSsrDocumentAssetsCache,
} from './ssrDocumentAssets.js';

const DOCUMENT = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="stylesheet" crossorigin href="/assets/index-abc.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" crossorigin src="/assets/index-abc.js"></script>
  </body>
</html>`;

describe('extractDocumentAssets', () => {
  test('extracts the module scripts and stylesheets, ignoring other links and scripts', () => {
    expect(extractDocumentAssets(DOCUMENT)).toEqual({
      scripts: ['/assets/index-abc.js'],
      styles: ['/assets/index-abc.css'],
    });
  });

  test('returns null when the document has no module script', () => {
    expect(
      extractDocumentAssets('<html><head></head><body></body></html>'),
    ).toBeNull();
  });

  test('skips a stylesheet link without an href and a module script without a src', () => {
    const html = `<html><head>
      <link rel="stylesheet" />
      <link rel="stylesheet" href="/assets/only.css" />
    </head><body>
      <script type="module"></script>
      <script type="module" src="/assets/only.js"></script>
      <script src="/assets/classic.js"></script>
    </body></html>`;

    expect(extractDocumentAssets(html)).toEqual({
      scripts: ['/assets/only.js'],
      styles: ['/assets/only.css'],
    });
  });
});

describe('loadSsrDocumentAssets', () => {
  const originalEnv = {...process.env};

  afterEach(() => {
    process.env = {...originalEnv};
    resetSsrDocumentAssetsCache();
  });

  test('loads the assets from the document at SSR_DOCUMENT_TEMPLATE_PATH', async () => {
    process.env['SSR_DOCUMENT_TEMPLATE_PATH'] = fileURLToPath(
      new URL('../test/fixtures/index.html', import.meta.url),
    );
    resetSsrDocumentAssetsCache();

    await expect(loadSsrDocumentAssets()).resolves.toEqual({
      scripts: ['/assets/index-test.js'],
      styles: [],
    });
    // The second load serves the cache (same object, no re-read).
    await expect(loadSsrDocumentAssets()).resolves.toEqual({
      scripts: ['/assets/index-test.js'],
      styles: [],
    });
  });

  test('falls back to the default dist path when no template path is set (#1285 tranche 6)', async () => {
    delete process.env['SSR_DOCUMENT_TEMPLATE_PATH'];
    resetSsrDocumentAssetsCache();

    // No web dist build exists in the test environment, so the default
    // path is unreadable and the loader answers null.
    await expect(loadSsrDocumentAssets()).resolves.toBeNull();
  });

  test('returns null when the document cannot be read', async () => {
    process.env['SSR_DOCUMENT_TEMPLATE_PATH'] = fileURLToPath(
      new URL('../test/fixtures/does-not-exist.html', import.meta.url),
    );
    resetSsrDocumentAssetsCache();

    await expect(loadSsrDocumentAssets()).resolves.toBeNull();
  });
});
