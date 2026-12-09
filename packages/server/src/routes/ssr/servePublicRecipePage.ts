import {
  buildPublicRecipeHead,
  buildRecipeJsonLd,
} from '@eciperay/client/pageHead';
import type {Request, Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {getParam} from '../../lib/getParam.js';
import {getShareTokenFromQuery} from '../../lib/getShareTokenFromQuery.js';
import {loadPublicRecipe} from '../../lib/loadPublicRecipe.js';
import type {renderPublicRecipeStreamDeterministic} from '../../lib/renderPublicRecipe.js';
import {
  buildPublicRecipeCanonicalUrl,
  getWebAppBaseUrl,
} from '../../lib/seoUrls.js';
import {applyPageHeadToTemplate} from '../../lib/ssrHead.js';
import {
  loadSsrDocumentTemplate,
  type SsrDocumentTemplateLoader,
} from '../../lib/ssrDocumentTemplate.js';

import {streamSsrDocument} from './streamSsrDocument.js';

type QueryFn = typeof defaultQuery;

export type PublicRecipeStreamRenderer =
  typeof renderPublicRecipeStreamDeterministic;

/**
 * Route-wiring tranche for #304: serve the public recipe page as streamed
 * server-rendered HTML at GET /recipe/:id/:slug, with the slug optional — GET
 * /recipe/:id serves the same page, whose rendered head declares the canonical
 * (slugged) URL.
 *
 * Anonymous only: the HTML is publicly cacheable, so a request carrying an
 * Authorization header or a share token returns `false` here and the caller
 * falls through to the SPA, which loads the personalized JSON view instead. A
 * slug mismatch redirects (301) to the canonical slug, mirroring the web host's
 * client-side canonical redirect. Denied and not-found loads both get a real
 * 404 — the SPA catch-all's soft-404 is what SSR replaces for this route.
 *
 * Since #793 the render streams inside the built SPA document (with the
 * AppShellPage header rendered), so the client bundle loads and takes
 * over at the same URL; when the document template is unavailable the
 * route falls through to the SPA — a bare fragment is never served.
 *
 * Returns true when the request was handled (HTML streamed, redirect, or 404
 * sent), false when the caller should fall through to the SPA.
 */
export const servePublicRecipePage = async (
  req: Request,
  res: Response,
  queryFn: QueryFn,
  render: PublicRecipeStreamRenderer,
  loadTemplate: SsrDocumentTemplateLoader = loadSsrDocumentTemplate,
): Promise<boolean> => {
  if (req.headers.authorization !== undefined) {
    return false;
  }
  if (getShareTokenFromQuery(req) !== undefined) {
    return false;
  }

  const id = getParam(req, 'id');
  const requestedSlug = getParam(req, 'slug');

  const result = await loadPublicRecipe({id, requestedSlug}, queryFn);

  if (result.kind === 'denied') {
    res.status(404).type('text/html');
    res.send('<h1>Recipe not found</h1>');
    return true;
  }

  if (result.body.slugMismatch) {
    res.redirect(301, `/recipe/${id}/${result.body.canonicalSlug}`);
    return true;
  }

  const template = await loadTemplate();
  if (!template) {
    return false;
  }

  res.status(200).type('text/html');
  res.set('Cache-Control', 'public, max-age=60');

  // #961: substitute this recipe's shared #414 head config (plus its
  // Recipe JSON-LD) into the template head before streaming, so the
  // initial HTML carries the recipe title/meta/canonical — the same
  // values RecipePageHead applies client-side after hydration.
  const canonicalUrl = buildPublicRecipeCanonicalUrl(getWebAppBaseUrl(), {
    id: result.body.recipe.id,
    slug: result.body.canonicalSlug,
  });
  const headTemplate = applyPageHeadToTemplate(
    template,
    buildPublicRecipeHead(result.body.recipe, canonicalUrl),
    buildRecipeJsonLd(
      result.body.recipe,
      canonicalUrl,
      result.body.communityRating,
    ),
  );

  await streamSsrDocument(res, headTemplate, options =>
    render(result.body, options),
  );
  return true;
};
