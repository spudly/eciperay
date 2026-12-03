import {readFile} from 'node:fs/promises';
import path from 'node:path';

import {WEB_DIST_DIR} from '../staticWeb.js';

/**
 * The built SPA document as an SSR streaming template (#793): the SSR
 * routes used to pipe the rendered page fragment straight into the
 * response — no doctype, no document, and above all no module script
 * tag, so the client bundle never loaded and the page never took over.
 * The built `packages/web/dist/index.html` is the one document the SPA
 * itself ships; splitting it at `<div id="root">` gives a head (doctype,
 * head, opening body, root open tag) and a tail (root close, the module
 * script tag, closing tags) with the SSR stream piped between them.
 */
export type SsrDocumentTemplate = {
  head: string;
  tail: string;
};

const ROOT_OPEN_TAG = '<div id="root">';

export const splitDocumentTemplate = (
  html: string,
): SsrDocumentTemplate | null => {
  const rootIndex = html.indexOf(ROOT_OPEN_TAG);
  if (rootIndex === -1) {
    return null;
  }
  const head = html.slice(0, rootIndex + ROOT_OPEN_TAG.length);
  let tail = html.slice(rootIndex + ROOT_OPEN_TAG.length);
  // The built root element is empty (`<div id="root"></div>`): the SSR
  // content replaces its (empty) children, so the tail starts after
  // the root's own closing tag.
  if (tail.startsWith('</div>')) {
    tail = tail.slice('</div>'.length);
  }
  return {head, tail};
};

let cachedTemplate: SsrDocumentTemplate | null | undefined;

/**
 * Load (and cache) the document template. The path resolves from
 * SSR_DOCUMENT_TEMPLATE_PATH when set (tests, non-standard layouts),
 * else the web dist directory staticWeb serves. Returns null when the
 * template is unavailable (API-only or dev runs without a web build):
 * callers fall through to the SPA exactly as staticWeb does — a bare
 * fragment is never served again.
 */
export const loadSsrDocumentTemplate =
  async (): Promise<SsrDocumentTemplate | null> => {
    if (cachedTemplate !== undefined) {
      return cachedTemplate;
    }
    const templatePath =
      process.env['SSR_DOCUMENT_TEMPLATE_PATH'] ??
      path.join(WEB_DIST_DIR, 'index.html');
    try {
      const html = await readFile(templatePath, 'utf8');
      cachedTemplate = splitDocumentTemplate(html);
    } catch {
      cachedTemplate = null;
    }
    return cachedTemplate;
  };

/** Test seam: drop the cached template so a new path/env can load. */
export const resetSsrDocumentTemplateCache = (): void => {
  cachedTemplate = undefined;
};

export type SsrDocumentTemplateLoader = typeof loadSsrDocumentTemplate;
