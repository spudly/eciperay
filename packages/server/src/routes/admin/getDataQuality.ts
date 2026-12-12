import type {AdminDataQualityItem} from '@eciperay/types';
import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {mapRowToRecipeDetail} from '../../lib/mapRowToRecipeDetail.js';
import {IMPORT_REWORD_FAILED_CHANGE_SUMMARY} from '../../lib/rewordRecipe.js';
import {GET_RECIPE_DETAILS_BATCH_SQL} from '../recipes/queries.js';

import {listNutritionMatches} from './nutritionMatches.js';
import {toDataQualityItem} from './shared.js';

type QueryFn = typeof defaultQuery;

type CandidateRow = {
  recipe_id: string;
  owner_id: string;
  owner_email: string;
  // Cheap column-level / existence flags computed in SQL (#957). They
  // are optional in the type because older test doubles may not
  // supply them; a missing flag never proves a recipe clean, so such
  // candidates always take the batched detail path below.
  has_image?: boolean;
  has_provenance?: boolean;
  has_ingredients?: boolean;
  has_instructions?: boolean;
  // Active version's change summary (#970): a failed import-time
  // reword flags the recipe for the queue, so such a candidate is
  // never provably clean.
  version_change_summary?: string | null;
  // #969: the owner's internal/test flag, so the queue never offers
  // make-public for a flagged owner's recipes.
  owner_is_internal_test?: boolean;
};

/**
 * Candidate list with the cheap issue signals pushed into SQL (#957):
 * `no-image` and `no-provenance` are column-level checks on the
 * recipe / its active version, and whether the active version has any
 * ingredients or instructions at all is an existence check. Together
 * they identify the one case that provably cannot appear in the
 * queue (see `isProvablyClean`).
 */
const LIST_CANDIDATES_SQL = `
  select r.id as recipe_id, r.user_id as owner_id, u.email as owner_email,
         u.is_internal_test as owner_is_internal_test,
         (rv.image_url is not null and rv.image_url <> '') as has_image,
         (r.provenance_source is not null and r.provenance_source <> '') as has_provenance,
         exists (
           select 1 from ingredients i where i.recipe_version_id = rv.id
         ) as has_ingredients,
         exists (
           select 1 from instructions ins where ins.recipe_version_id = rv.id
         ) as has_instructions,
         rv.change_summary as version_change_summary
  from recipes r
  join users u on u.id = r.user_id
  join recipe_versions rv on rv.id = r.active_version_id
  order by r.updated_at desc
`;

/**
 * A candidate is provably clean — it cannot produce any queue item —
 * only when ALL of these hold: it has an image and a provenance
 * record (so neither column-level issue applies), and its active
 * version has no ingredients and no instructions. With no
 * instructions, none of the shared `recipeWarnings` rules can fire
 * (they all read ingredient/instruction data) and `never-linked`
 * cannot apply (it requires at least one ingredient); with no
 * ingredients there is likewise nothing to warn about. Any other
 * candidate might carry a warning that only the shared warnings
 * module can compute from the full detail, so it must be loaded —
 * in one batched query, never per recipe.
 */
const isProvablyClean = (candidate: CandidateRow): boolean =>
  candidate.has_image === true &&
  candidate.has_provenance === true &&
  candidate.has_ingredients === false &&
  candidate.has_instructions === false &&
  candidate.version_change_summary !== IMPORT_REWORD_FAILED_CHANGE_SUMMARY;

/**
 * GET /admin/data-quality (#831, batched in #957): the backfill queue
 * across ALL users' recipes.
 *
 * This used to await the full recipe-detail query once per recipe,
 * serially, so the page's load time grew linearly with the total
 * recipe count. Following the #644 `listMealPlansForUser` batching
 * pattern, the endpoint now issues a CONSTANT number of queries
 * regardless of recipe count: one candidate query (with the cheap
 * flags above pushed into SQL) plus at most one batched detail query
 * (`id = any($1)` variant of the detail projection) for every
 * candidate that is not provably clean. Detail rows are grouped in
 * memory by recipe id and projected in candidate order, warnings are
 * still computed with the SHARED warnings module
 * (`@eciperay/client/recipeWarnings`, via `toDataQualityItem` — the
 * same rules the web/app detail views use), and only recipes with at
 * least one issue are returned, so the queue is identical in content
 * and order to the old per-recipe path.
 */
export const getDataQuality = async (
  res: Response,
  queryFn: QueryFn,
) => {
  const candidates = await queryFn<CandidateRow>(LIST_CANDIDATES_SQL);
  const candidatesToLoad = candidates.rows.filter(
    candidate => !isProvablyClean(candidate),
  );

  const detailRowsByRecipeId = new Map<string, unknown>();
  if (candidatesToLoad.length > 0) {
    const detailResult = await queryFn(GET_RECIPE_DETAILS_BATCH_SQL, [
      candidatesToLoad.map(candidate => candidate.recipe_id),
    ]);
    for (const row of detailResult.rows) {
      const detailRow = row as {id?: string};
      if (detailRow.id) {
        detailRowsByRecipeId.set(detailRow.id, row);
      }
    }
  }

  const items: AdminDataQualityItem[] = [];
  for (const candidate of candidatesToLoad) {
    const row = detailRowsByRecipeId.get(candidate.recipe_id);
    if (!row) {
      continue;
    }
    const detail = mapRowToRecipeDetail(
      row as Parameters<typeof mapRowToRecipeDetail>[0],
    );
    const item = toDataQualityItem(detail, {
      ownerId: candidate.owner_id,
      ownerEmail: candidate.owner_email,
      ownerIsInternalTest: candidate.owner_is_internal_test === true,
    });
    if (item) {
      items.push(item);
    }
  }
  // #1051: the matching-confirmation queue rides the same payload —
  // the DQ page is the one surface for both, per the issue's
  // coordination requirement (no parallel flow).
  const nutritionMatches = await listNutritionMatches(queryFn);
  res.json({items, nutritionMatches});
};
