import {readFile} from 'node:fs/promises';
import path from 'node:path';

import {WEB_DIST_DIR} from '../staticWeb.js';

/**
 * The built document's client assets (#984): the SSR renderer
 * streams a full HTML document from the React tree, and the assets
 * it must carry — the bundle's module scripts and stylesheets —
 * come from the one built document
 * (`packages/web/dist/index.html`), extracted here so the assets
 * the SSR document carries are exactly the ones the build ships.
 */
export type SsrDocumentAssets = {
  scripts: string[];
  styles: string[];
};

const attributeValue = (tag: string, attribute: string): string | undefined =>
  new RegExp(`${attribute}="([^"]+)"`).exec(tag)?.[1];

export const extractDocumentAssets = (
  html: string,
): SsrDocumentAssets | null => {
  const styles: string[] = [];
  for (const match of html.matchAll(/<link[^>]*>/g)) {
    const tag = match[0];
    if (tag.includes('rel="stylesheet"')) {
      const href = attributeValue(tag, 'href');
      if (href) {
        styles.push(href);
      }
    }
  }
  const scripts: string[] = [];
  for (const match of html.matchAll(/<script[^>]*>/g)) {
    const tag = match[0];
    if (tag.includes('type="module"')) {
      const src = attributeValue(tag, 'src');
      if (src) {
        scripts.push(src);
      }
    }
  }
  // Without the bundle's module script the document can never boot
  // the client: that is not a document the SSR layer may serve, so
  // it reports unavailable and the caller answers a loud 500
  // (#984 R5: there is no SPA document fallback to fall through to).
  return scripts.length > 0 ? {scripts, styles} : null;
};

let cachedAssets: SsrDocumentAssets | null | undefined;

/**
 * Load (and cache) the built document's assets. The path resolves
 * from SSR_DOCUMENT_TEMPLATE_PATH when set (tests, non-standard
 * layouts), else the web dist directory staticWeb serves. Returns
 * null when the document is unavailable (API-only or dev runs
 * without a web build): the caller answers a loud 500 — an
 * asset-less SSR document is never served (#984 R5).
 */
export const loadSsrDocumentAssets =
  async (): Promise<SsrDocumentAssets | null> => {
    if (cachedAssets !== undefined) {
      return cachedAssets;
    }
    const documentPath =
      process.env['SSR_DOCUMENT_TEMPLATE_PATH'] ??
      path.join(WEB_DIST_DIR, 'index.html');
    try {
      const html = await readFile(documentPath, 'utf8');
      cachedAssets = extractDocumentAssets(html);
    } catch {
      cachedAssets = null;
    }
    return cachedAssets;
  };

/** Test seam: drop the cached assets so a new path/env can load. */
export const resetSsrDocumentAssetsCache = (): void => {
  cachedAssets = undefined;
};

export type SsrDocumentAssetsLoader = typeof loadSsrDocumentAssets;
