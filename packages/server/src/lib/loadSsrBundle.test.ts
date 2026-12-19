import {mkdtemp, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

import {loadSsrBundle} from './loadSsrBundle.js';

describe('loadSsrBundle (#1266)', () => {
  test('loads a bundle whose only import is a Node builtin and exposes its renderer', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'ssr-bundle-'));
    const bundlePath = path.join(dir, 'renderApp.mjs');
    await writeFile(
      bundlePath,
      [
        "import {createRequire} from 'node:module';",
        'const require = createRequire(import.meta.url);',
        "export const appSsrRenderer = {kind: typeof require, url: import.meta.url};",
        '',
      ].join('\n'),
    );

    const bundle = await loadSsrBundle(bundlePath);

    expect(bundle.appSsrRenderer).toMatchObject({kind: 'function'});
    // import.meta.url inside the bundle names the bundle file
    // itself — the createRequire banner depends on it.
    expect(
      (bundle.appSsrRenderer as {url: string}).url,
    ).toContain('renderApp.mjs');
  });

  test('bridges an import whose module has no default export', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'ssr-bundle-'));
    const bundlePath = path.join(dir, 'renderApp.mjs');
    await writeFile(
      bundlePath,
      [
        "import {answer} from 'data:text/javascript,export const answer = 42;';",
        'export const appSsrRenderer = {answer};',
        '',
      ].join('\n'),
    );

    const bundle = await loadSsrBundle(bundlePath);

    expect(bundle.appSsrRenderer).toMatchObject({answer: 42});
  });

  test('bridges a dynamic import inside the bundle through the vm linker', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'ssr-bundle-'));
    const bundlePath = path.join(dir, 'renderApp.mjs');
    await writeFile(
      bundlePath,
      [
        "const pathModule = await import('node:path');",
        'export const appSsrRenderer = {dynamicKeyCount: Object.keys(pathModule).length};',
        '',
      ].join('\n'),
    );

    const bundle = await loadSsrBundle(bundlePath);

    expect(
      (bundle.appSsrRenderer as {dynamicKeyCount: number}).dynamicKeyCount,
    ).toBeGreaterThan(5);
  });
});
