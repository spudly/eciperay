import type {Express} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {buildAssetLinks} from '../../lib/buildAssetLinks.js';
import {buildRobotsTxt} from '../../lib/buildRobotsTxt.js';
import {getWebAppBaseUrl} from '../../lib/seoUrls.js';

import {serveSitemap} from './sitemap.js';

type QueryFn = typeof defaultQuery;

export const attachSeoRoutes = (
  app: Express,
  queryFn: QueryFn = defaultQuery,
): void => {
  app.get('/robots.txt', (_req, res) => {
    const sitemapUrl = new URL('/sitemap.xml', getWebAppBaseUrl()).toString();
    res.type('text/plain');
    res.send(buildRobotsTxt(sitemapUrl));
  });

  app.get('/sitemap.xml', (_req, res, next) => {
    serveSitemap(res, queryFn).catch(next);
  });

  // Digital Asset Links (#823): served from the server like
  // robots.txt so the SPA fallback in staticWeb (registered after
  // these routes) can never swallow it with index.html, and so the
  // content type is application/json rather than whatever a static
  // file host would infer for a dot-directory path.
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    res.type('application/json');
    res.send(JSON.stringify(buildAssetLinks()));
  });
};
