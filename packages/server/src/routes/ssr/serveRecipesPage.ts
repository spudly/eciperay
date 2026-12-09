import {buildPublicPageHead} from '@eciperay/client/pageHead';
import type {Request, Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {lookupAuthUserFromCookie} from '../../lib/getAuthUser.js';
import {loadRecipesPageData} from '../../lib/loadRecipesPageData.js';
import type {renderRecipesStreamDeterministic} from '../../lib/renderRecipes.js';
import {getWebAppBaseUrl} from '../../lib/seoUrls.js';
import {applyPageHeadToTemplate} from '../../lib/ssrHead.js';
import {
  loadSsrDocumentTemplate,
  type SsrDocumentTemplateLoader,
} from '../../lib/ssrDocumentTemplate.js';

import {streamSsrDocument} from './streamSsrDocument.js';

type QueryFn = typeof defaultQuery;

export type RecipesStreamRenderer = typeof renderRecipesStreamDeterministic;

/**
 * Serve the unified browse page as streamed server-rendered HTML at GET
 * /recipes (#622, Stephen's 2026-11-21 decision: /recipes survives, /discover
 * is removed entirely): the one unified browse page, served at this URL — never
 * a redirect.
 *
 * Since #793 the render streams inside the built SPA document (the
 * template's module script tag is what loads the client bundle, which
 * takes over at the same URL), with the AppShellPage header rendered in
 * both variants. Personalization branches on the session cookie (the
 * web client dual-writes its localStorage session to a cookie — a
 * document navigation carries no Authorization header): authenticated
 * → the signed-in variant with `Cache-Control: private, no-store` and
 * `Vary: Cookie` (per-user HTML must never ride the public cache);
 * absent/invalid cookie → the public render with the short public TTL;
 * auth lookup `unavailable` → fall through to the SPA rather than serve
 * a signed-in user the anonymous page as if it were theirs. When the
 * document template is unavailable (API-only or dev runs) the route
 * likewise falls through — a bare fragment is never served again.
 *
 * Returns true when the request was handled (HTML streamed or an error sent),
 * false when the caller should fall through to the SPA.
 */
export const serveRecipesPage = async (
  req: Request,
  res: Response,
  queryFn: QueryFn,
  render: RecipesStreamRenderer,
  loadTemplate: SsrDocumentTemplateLoader = loadSsrDocumentTemplate,
): Promise<boolean> => {
  const template = await loadTemplate();
  if (!template) {
    return false;
  }

  const auth = await lookupAuthUserFromCookie(req);
  if (auth.status === 'unavailable') {
    return false;
  }

  const data = await loadRecipesPageData(
    queryFn,
    auth.status === 'authenticated' ? auth.user : null,
  );

  res.status(200).type('text/html');
  if (data.signedIn) {
    res.set('Cache-Control', 'private, no-store');
    res.set('Vary', 'Cookie');
  } else {
    res.set('Cache-Control', 'public, max-age=60');
  }

  // #961: substitute the /recipes page's shared #414 head config
  // (buildStaticPageHead via buildPublicPageHead) into the template
  // head before streaming, so the Discover title/description are in
  // the initial HTML instead of only after hydration.
  const head = buildPublicPageHead(getWebAppBaseUrl(), '/recipes');
  const headTemplate = head
    ? applyPageHeadToTemplate(template, head)
    : template;

  await streamSsrDocument(res, headTemplate, options =>
    render(data, options),
  );
  return true;
};
