import assert from 'node:assert';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

/**
 * Smoke test for the built SSR bundle (#984): load dist-ssr/renderApp.mjs
 * in this plain Node process — no browser globals installed, no shims —
 * and assert the renderer contract is present. This is the regression
 * test for the bundle's browser simulation: if any module in the web
 * graph goes back to touching browser globals at load time, importing
 * the bundle throws here instead of silently working under a fake
 * window/storage in production.
 */
const serverRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const bundleUrl = pathToFileURL(
  path.join(serverRoot, 'dist-ssr', 'renderApp.mjs'),
).href;

const loaded = (await import(bundleUrl)) as {
  appSsrRenderer?: {query?: unknown; render?: unknown};
};

assert.equal(
  typeof loaded.appSsrRenderer?.query,
  'function',
  'the SSR bundle must export appSsrRenderer.query',
);
assert.equal(
  typeof loaded.appSsrRenderer?.render,
  'function',
  'the SSR bundle must export appSsrRenderer.render',
);
assert.equal(
  (globalThis as {window?: unknown}).window,
  undefined,
  'loading the SSR bundle must not install a window global',
);

console.log('SSR bundle loads in plain Node with no browser globals.');
