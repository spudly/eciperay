import {pathToFileURL} from 'node:url';

import type {Express, Request} from 'express';
import type {
  PipeableStream,
  RenderToPipeableStreamOptions,
} from 'react-dom/server';

import {
  loadSsrDocumentTemplate,
  type SsrDocumentTemplateLoader,
} from '../../lib/ssrDocumentTemplate.js';

import {streamSsrDocument} from './streamSsrDocument.js';

export type AppSsrQueryResult = {
  redirectLocation?: string;
  statusCode: number;
};

export type AppSsrRenderer = {
  query: (url: string) => Promise<AppSsrQueryResult>;
  render: (
    url: string,
    options: RenderToPipeableStreamOptions,
  ) => Promise<PipeableStream>;
};

// Load the app renderer: the bundled SSR entry in production
// (SSR_RENDERER_BUNDLE_PATH, built by scripts/buildSsrBundle.ts),
// the web package's source entry everywhere else.
const loadAppRenderer = async (): Promise<AppSsrRenderer> => {
  const bundlePath = process.env['SSR_RENDERER_BUNDLE_PATH'];
  if (bundlePath !== undefined) {
    const bundle = (await import(pathToFileURL(bundlePath).href)) as {
      appSsrRenderer: AppSsrRenderer;
    };
    return bundle.appSsrRenderer;
  }
  const sourceEntry = new URL(
    '../../../../web/src/ssrEntry.tsx',
    import.meta.url,
  ).href;
  const source = (await import(sourceEntry)) as {
    appSsrRenderer: AppSsrRenderer;
  };
  return source.appSsrRenderer;
};

const requestUrl = (req: Request): string =>
  `http://${req.get('host') ?? 'localhost'}${req.originalUrl}`;

/**
 * Attach the ONE SSR handler (#984 fix round): every GET that
 * reaches here is rendered on the server through the web router's
 * static handler (packages/web/src/ssrEntry.tsx) — there is no
 * per-route table and no page is excluded. Gated on
 * SSR_PUBLIC_RECIPE=1 (the existing deployment flag; default off)
 * so the handler stays dark until the deployment enables it. The
 * renderer loads lazily inside the handler: a static import would
 * load the web/DS graph on every server start. Tests inject a
 * renderer directly. When the document template is unavailable the
 * request falls through to the SPA — a bare fragment is never
 * served.
 */
export const attachSsrRoutes = (
  app: Express,
  loadTemplate: SsrDocumentTemplateLoader = loadSsrDocumentTemplate,
  injectedRenderer?: AppSsrRenderer,
): void => {
  if (
    injectedRenderer === undefined &&
    process.env['SSR_PUBLIC_RECIPE'] !== '1'
  ) {
    return;
  }

  app.use((req, res, next) => {
    if (req.method !== 'GET') {
      next();
      return;
    }
    const run = async (): Promise<void> => {
      const renderer = injectedRenderer ?? (await loadAppRenderer());
      const url = requestUrl(req);
      const {redirectLocation, statusCode} = await renderer.query(url);
      if (redirectLocation !== undefined) {
        res.redirect(statusCode, redirectLocation);
        return;
      }
      const template = await loadTemplate();
      if (!template) {
        next();
        return;
      }
      res.status(statusCode).type('text/html');
      // Personalized HTML never rides a shared cache: a request
      // carrying credentials gets a private response; the rest get
      // the short public TTL the bespoke routes used.
      if (
        req.headers.authorization !== undefined ||
        req.headers.cookie !== undefined
      ) {
        res.set('Cache-Control', 'private, no-store');
        res.set('Vary', 'Cookie');
      } else {
        res.set('Cache-Control', 'public, max-age=60');
      }
      await streamSsrDocument(res, template, options =>
        renderer.render(url, options),
      );
    };
    run().catch(next);
  });
};
