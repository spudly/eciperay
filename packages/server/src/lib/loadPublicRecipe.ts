import type {PublicRecipeResponse} from '@eciperay/types';
import {z} from 'zod';

import {query as defaultQuery} from '../db/query.js';
import {GET_PUBLIC_RECIPE_DETAIL_SQL} from '../routes/recipes/sqlConstants.js';

import {buildRecipeDetailWithRatings} from './buildRecipeDetailWithRatings.js';
import {mapRowToPublicRecipeDetail} from './mapRowToRecipeDetail.js';
import {loadIssuedShareTokenHashes} from './issuedShareTokens.js';
import {
  resolvePublicRecipeAccess,
  toRecipeAccessRecord,
  withIssuedShareTokenHashes,
  type PublicReadDenial,
} from './recipeAccess.js';
import {
  getShareAccessBasis,
  recordShareGrant,
  shouldAutoRecordShareGrant,
} from './shareGrant.js';

type QueryFn = typeof defaultQuery;

export type LoadPublicRecipeResult =
  | {kind: 'ok'; body: PublicRecipeResponse}
  | {kind: 'denied'; denial: PublicReadDenial};

export type LoadPublicRecipeArgs = {
  id: string;
  requestedSlug?: string;
  shareToken?: string;
  userId?: string;
};

/**
 * The public-recipe data load, extracted from the HTTP handler (#304 SSR Phase
 * 0 spike) so a server-side renderer can load the exact same view data through
 * the server's own data access — no internal HTTP hop. Behavior matches the
 * handler it was extracted from: access resolution, the auto-recorded share
 * grant for signed-in non-owners, the canonical slug / slug-mismatch flag, and
 * the ratings view data.
 */
export const loadPublicRecipe = async (
  args: LoadPublicRecipeArgs,
  queryFn: QueryFn,
): Promise<LoadPublicRecipeResult> => {
  const {id, requestedSlug, shareToken, userId} = args;

  // recipes.id is a uuid column: a malformed id would otherwise surface as
  // a Postgres "invalid input syntax for type uuid" error instead of a
  // clean not_found (#707 — same guard as getRecipe #313, applied here so
  // both the API handler and the SSR page route are covered).
  if (!z.uuid().safeParse(id).success) {
    return {kind: 'denied', denial: 'not_found'};
  }

  const result = await queryFn(GET_PUBLIC_RECIPE_DETAIL_SQL, [id]);
  const row = result.rows[0] as
    Parameters<typeof mapRowToPublicRecipeDetail>[0] | undefined;

  if (!row) {
    return {kind: 'denied', denial: 'not_found'};
  }

  const accessRecord = withIssuedShareTokenHashes(
    toRecipeAccessRecord(row),
    shareToken ? await loadIssuedShareTokenHashes(id, queryFn) : [],
  );
  // One query, one snapshot: the access decision and the grant-recording
  // decision below share the same basis, so a family revocation landing
  // mid-request cannot split them (#617).
  const basis = userId
    ? await getShareAccessBasis(id, userId, queryFn)
    : {hasIndividualGrant: false, hasFamilyGrant: false};
  const hasShareGrant = basis.hasIndividualGrant || basis.hasFamilyGrant;

  const denial = resolvePublicRecipeAccess(accessRecord, {
    shareToken,
    userId,
    hasShareGrant,
  });

  if (denial !== null) {
    return {kind: 'denied', denial};
  }

  if (shouldAutoRecordShareGrant(userId, row.user_id) && !basis.hasFamilyGrant) {
    // A family recipient's access must end when the designation is revoked
    // (#617), so a family visit never mints a per-recipe grant that would
    // survive revocation.
    await recordShareGrant(id, userId, 'link', queryFn);
  }

  const recipe = mapRowToPublicRecipeDetail(row);
  const canonicalSlug = row.slug;
  const slugMismatch =
    requestedSlug !== undefined &&
    requestedSlug !== '' &&
    requestedSlug !== canonicalSlug;

  const ratings = await buildRecipeDetailWithRatings(row, userId, queryFn);

  const body: PublicRecipeResponse = {
    recipe,
    canonicalSlug,
    communityRating: ratings.communityRating,
    viewerRating: ratings.viewerRating,
    viewerRatingIsStale: ratings.viewerRatingIsStale,
    ...(slugMismatch ? {slugMismatch: true} : {}),
    // Viewer-relative ownership (#825): the recipe payload itself
    // never names the owner, but a signed-in owner on the public
    // route needs to know the recipe is theirs so the web host can
    // render the owner form. Only ever set (true) for the owner.
    ...(userId !== undefined && userId === row.user_id
      ? {viewerIsOwner: true}
      : {}),
  };
  return {kind: 'ok', body};
};
