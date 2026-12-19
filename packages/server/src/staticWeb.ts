import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import express, {type Express} from 'express';

const serverSrcDir = path.dirname(fileURLToPath(import.meta.url));

export const WEB_DIST_DIR = path.resolve(serverSrcDir, '../../web/dist');

export const isWebDistAvailable = (): boolean => existsSync(WEB_DIST_DIR);

/**
 * Serve the built web app's static assets only (#984 R5). Every
 * document request is answered by the SSR handler: the SPA
 * index.html fallback is retired, so a page request that reaches
 * past the SSR handler is a 404, never a silently served shell.
 * The consent page's noindex head is likewise no longer injected
 * here — the SSR document renders it via StaticPageHead.
 *
 * Built bundle files live under the hashed assets directory, so
 * they are cached immutably for a year (T8 cache pass); any other
 * dist file (favicons, manifest) keeps the default short cache so
 * a replacement is picked up promptly.
 */
export const attachWebStaticAssets = (
  app: Express,
  distDir = WEB_DIST_DIR,
): void => {
  app.use(
    express.static(distDir, {
      fallthrough: true,
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.set('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
};
