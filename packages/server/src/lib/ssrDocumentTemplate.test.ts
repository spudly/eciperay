import {fileURLToPath} from 'node:url';

import {
  loadSsrDocumentTemplate,
  resetSsrDocumentTemplateCache,
  splitDocumentTemplate,
} from './ssrDocumentTemplate.js';

describe('splitDocumentTemplate', () => {
  test('splits the built document at the root element, keeping the script tag in the tail', () => {
    const html =
      '<!doctype html><html><head><title>Eciperay</title></head><body><div id="root"></div><script type="module" src="/assets/index-abc.js"></script></body></html>';

    const template = splitDocumentTemplate(html);

    expect(template?.head).toBe(
      '<!doctype html><html><head><title>Eciperay</title></head><body><div id="root">',
    );
    expect(template?.tail).toBe(
      '<script type="module" src="/assets/index-abc.js"></script></body></html>',
    );
  });

  test('returns null when the document has no root element', () => {
    expect(splitDocumentTemplate('<html><body></body></html>')).toBeNull();
  });
});

describe('loadSsrDocumentTemplate', () => {
  const originalEnv = {...process.env};

  afterEach(() => {
    process.env = {...originalEnv};
    resetSsrDocumentTemplateCache();
  });

  test('loads and splits the template named by SSR_DOCUMENT_TEMPLATE_PATH', async () => {
    process.env['SSR_DOCUMENT_TEMPLATE_PATH'] = fileURLToPath(
      new URL('../test/fixtures/index.html', import.meta.url),
    );
    resetSsrDocumentTemplateCache();

    const template = await loadSsrDocumentTemplate();

    expect(template?.head).toContain('<!doctype html>');
    expect(template?.head).toContain('<div id="root">');
    expect(template?.tail).toContain(
      '<script type="module" src="/assets/index-test.js"></script>',
    );
  });

  test('falls back to the web dist path when no env override is set', async () => {
    delete process.env['SSR_DOCUMENT_TEMPLATE_PATH'];
    resetSsrDocumentTemplateCache();

    // No web build exists in this environment, so the dist template
    // is unavailable and the loader reports null (SPA fall-through).
    await expect(loadSsrDocumentTemplate()).resolves.toBeNull();
  });

  test('returns null when the template file does not exist', async () => {
    process.env['SSR_DOCUMENT_TEMPLATE_PATH'] = '/nonexistent/index.html';
    resetSsrDocumentTemplateCache();

    await expect(loadSsrDocumentTemplate()).resolves.toBeNull();
  });
});

describe('loadSsrDocumentTemplate caching', () => {
  test('a second load serves the cached template', async () => {
    process.env['SSR_DOCUMENT_TEMPLATE_PATH'] = fileURLToPath(
      new URL('../test/fixtures/index.html', import.meta.url),
    );
    resetSsrDocumentTemplateCache();

    const first = await loadSsrDocumentTemplate();
    const second = await loadSsrDocumentTemplate();

    expect(second).toBe(first);
  });
});
