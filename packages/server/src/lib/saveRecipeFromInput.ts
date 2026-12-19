import type {
  CreateRecipeResult,
  RecipeDetail,
  RecipeInput,
  VersionCreatedVia,
} from '@eciperay/types';

import {runTransactional} from '../db/withTransaction.js';
import {query as defaultQuery} from '../db/query.js';
import {
  GET_RECIPE_DETAIL_SQL,
  deleteIngredientsByVersionId,
  deleteInstructionsByVersionId,
  deleteRecipeTagsByVersionId,
  insertIngredients,
  insertInstructions,
  linkTags,
  remapIngredientIdsForNewVersion,
  remapIngredientIdsForReplace,
} from '../routes/recipes/queries.js';
import {
  buildVersionOptions,
  getNextVersionNumber,
  incrementContentRevision,
  insertLineage,
  insertVersion,
  setActiveVersion,
  updateRecipeSlug,
  updateVersion,
} from '../routes/recipes/versionQueries.js';

import {
  defaultVisibilityForProvenance,
  deriveRecipeProvenance,
  resolveExplicitProvenance,
} from './recipeProvenance.js';
import {
  autoImageContextFromDetail,
  scheduleAutoGenerateRecipeImage,
} from './autoGenerateRecipeImage.js';
import {
  applyAiIngredientLinkProposal,
  applyImportAiIngredientLinks,
  isImportCreatedVia,
  withDeterministicIngredientLinks,
} from './autoLinkIngredients.js';
import {
  finalizeImportedRecipeInput,
  warningsForDetail,
  type RecipeWarning,
} from './importWarnings.js';
import {
  prepareComponentReferenceRows,
  scheduleReferencingParentsNutritionPending,
} from './expandComponentIngredients.js';
import {mapRowToRecipeDetail} from './mapRowToRecipeDetail.js';
import {scheduleNutritionRefresh} from './refreshRecipeNutrition.js';
import {slugifyRecipeTitle} from './slugifyRecipeTitle.js';
import {touchMealsForRecipe} from './touchMealsForRecipe.js';

type QueryFn = typeof defaultQuery;

type SaveRecipeFromInputOptions = {
  userId: string;
  supabaseUid?: string;
  input: RecipeInput;
  recipeId?: string;
  versionId?: string;
  createdVia?: VersionCreatedVia;
  /** Explicit provenance detail where the creation path collects one (e.g. cookbook identification for a photo import, #609). */
  provenanceDetail?: string | null;
  /** Source author name the creation path captured (e.g. the schema.org `author` on a URL import, #900); stored on the provenance record. */
  provenanceAuthor?: string | null;
  /** Change summary recorded on the first version (e.g. the import-time reword result, #970 — the same representation the admin reword action records on its new version). */
  versionChangeSummary?: string | null;
  /**
   * The creation path's instructions were reworded (#1081 final
   * tranche: the import path's transient `reworded` boolean writes
   * the persisted field on save) — stamp `instructions_reworded_at`.
   */
  instructionsReworded?: boolean;
  /**
   * The save changed no instructions or ingredients (#1081 trigger
   * condition — e.g. a tips-only edit routed here by putRecipe):
   * preserve `instructions_reworded_at` instead of clearing it.
   */
  preserveInstructionsReworded?: boolean;
};

const SET_INSTRUCTIONS_REWORDED_AT_SQL = `
  update recipes set instructions_reworded_at = now() where id = $1
`;

const CLEAR_INSTRUCTIONS_REWORDED_AT_SQL = `
  update recipes set instructions_reworded_at = null where id = $1
`;

export class RecipeNotFoundError extends Error {
  constructor() {
    super('Recipe not found');
    this.name = 'RecipeNotFoundError';
  }
}

const FOREIGN_INGREDIENT_IDS_SQL = `
  select id, recipe_version_id from ingredients where id = any($1)
`;

const replaceVersionChildren = async (
  versionId: string,
  input: RecipeInput,
  queryFn: QueryFn,
) => {
  // #1274 recurrence: the deletes below only clear THIS version's
  // rows, so re-inserting the input's ingredient IDs verbatim still
  // violates ingredients_pkey when an incoming ID is owned by a
  // different version — e.g. a payload built from another version's
  // detail (the 2026-12-18 production recurrence on the in-place
  // saveRecipeFromInput path, which the #1277 new-version remap did
  // not cover), or when the payload duplicates an ID. Find foreign
  // IDs BEFORE the delete and remap those (plus duplicates) to
  // fresh IDs; this version's own IDs are preserved, as before.
  const incomingIds = [
    ...new Set(
      input.ingredients.flatMap(ingredient =>
        ingredient.id ? [ingredient.id] : [],
      ),
    ),
  ];
  let foreignIds = new Set<string>();
  if (incomingIds.length > 0) {
    const existing = await queryFn<{
      id: string;
      recipe_version_id: string;
    }>(FOREIGN_INGREDIENT_IDS_SQL, [incomingIds]);
    // Same result-shape normalization as assertReferencesBelongToVersion
    // (#738): {rows} or a bare rows array; anything else yields no rows.
    const rawRows = Array.isArray(existing) ? existing : existing.rows;
    const rows: {id: string; recipe_version_id: string}[] = Array.isArray(
      rawRows,
    )
      ? rawRows
      : [];
    foreignIds = new Set(
      rows
        .filter(
          row => row.recipe_version_id !== versionId && incomingIds.includes(row.id),
        )
        .map(row => row.id),
    );
  }
  const {ingredients, instructions} = remapIngredientIdsForReplace(
    input.ingredients,
    input.instructions,
    foreignIds,
  );
  await deleteIngredientsByVersionId(versionId, queryFn);
  await deleteInstructionsByVersionId(versionId, queryFn);
  await deleteRecipeTagsByVersionId(versionId, queryFn);
  await insertIngredients(versionId, ingredients, queryFn);
  await insertInstructions(versionId, instructions, queryFn);
  await linkTags(versionId, input.tagIds, queryFn);
};

// #969: the visibility write enforces the internal/test-account guard
// in SQL — when the recipe's owner ($6) is flagged
// users.is_internal_test, the stored visibility is forced to 'private'
// no matter what visibility the create path resolved (public-by-default
// provenance default or an explicit caller override). Doing it in this
// statement covers every creation path that funnels through
// createLineageWithVersion: manual create, URL/text/image/bulk import,
// AI create sessions, and the MCP create_recipe tool (which posts to
// the same server endpoint).
const SET_PROVENANCE_SQL = `
  update recipes
  set provenance_source = $2, provenance_detail = $3, provenance_author = $4,
      visibility = case
        when exists (
          select 1 from users where id = $6 and is_internal_test
        ) then 'private'
        else $5
      end
  where id = $1
`;

const createLineageWithVersion = async (opts: {
  input: RecipeInput;
  userId: string;
  createdVia: VersionCreatedVia;
  queryFn: QueryFn;
  provenanceDetail?: string | null;
  provenanceAuthor?: string | null;
  versionChangeSummary?: string | null;
  instructionsReworded?: boolean;
}): Promise<CreateRecipeResult> => {
  const {userId, createdVia, queryFn, provenanceDetail, provenanceAuthor, versionChangeSummary, instructionsReworded} = opts;
  // #1078: the deterministic ingredient matcher runs on every create
  // through this shared layer (manual create and every import),
  // unioned with any references the caller sent.
  const input = withDeterministicIngredientLinks(opts.input);
  // #609: every new recipe records its provenance at creation (derived
  // from the creation path; validated per type) and takes the
  // public-by-default visibility for that provenance. A caller-declared
  // provenance (tranche 3, the MCP create path) is validated by the same
  // per-type rules instead of the derivation, and an explicit visibility
  // overrides the provenance-based default.
  const provenance = input.provenance
    ? resolveExplicitProvenance(input.provenance, input)
    : deriveRecipeProvenance(createdVia, input, provenanceDetail);
  const visibility =
    input.visibility ?? defaultVisibilityForProvenance(provenance);
  const lineage = await insertLineage(
    userId,
    slugifyRecipeTitle(input.title),
    queryFn,
  );
  const recipeId = lineage.rows[0]?.id;
  if (!recipeId) {
    throw new Error('Failed to create recipe lineage');
  }
  const version = await insertVersion(
    buildVersionOptions({
      input,
      recipeId,
      versionNumber: 1,
      createdVia,
      extras: {changeSummary: versionChangeSummary ?? null},
    }),
    queryFn,
  );
  const versionId = version.rows[0]?.id;
  if (!versionId) {
    throw new Error('Failed to create recipe version');
  }
  // #900: a caller-declared provenance author wins; otherwise the
  // creation path's captured author (e.g. a URL import's schema.org
  // author) is stored. Blank names record as no author.
  const authorName =
    provenance.author?.trim() || provenanceAuthor?.trim() || null;
  await queryFn(SET_PROVENANCE_SQL, [
    recipeId,
    provenance.source,
    provenance.detail,
    authorName,
    visibility,
    userId,
  ]);
  await setActiveVersion(recipeId, versionId, queryFn);
  if (instructionsReworded) {
    await queryFn(SET_INSTRUCTIONS_REWORDED_AT_SQL, [recipeId]);
  }
  const ingredients = await prepareComponentReferenceRows(
    recipeId,
    input.ingredients,
    userId,
    queryFn,
  );
  await insertIngredients(versionId, ingredients, queryFn);
  await insertInstructions(versionId, input.instructions, queryFn);
  await linkTags(versionId, input.tagIds, queryFn);
  return {recipeId, versionId};
};

const updateExistingVersion = async (
  recipeId: string,
  versionId: string,
  input: RecipeInput,
  queryFn: QueryFn,
  userId: string,
  preserveInstructionsReworded = false,
) => {
  const result = await updateVersion(
    versionId,
    buildVersionOptions({
      input,
      recipeId: '',
      versionNumber: 0,
      createdVia: 'manual',
    }),
    queryFn,
  );
  if (result.rowCount === 0) {
    throw new RecipeNotFoundError();
  }
  await updateRecipeSlug(recipeId, slugifyRecipeTitle(input.title), queryFn);
  await incrementContentRevision(recipeId, queryFn);
  // #1081: a hand edit of ingredients/instructions means the stored
  // text is no longer the reworded text, so the reworded state
  // clears — unless the caller established (via the trigger
  // condition) that neither changed. Metadata-only saves go through
  // saveRecipeMetadata and always preserve it.
  if (!preserveInstructionsReworded) {
    await queryFn(CLEAR_INSTRUCTIONS_REWORDED_AT_SQL, [recipeId]);
  }
  const ingredients = await prepareComponentReferenceRows(
    recipeId,
    input.ingredients,
    userId,
    queryFn,
  );
  await replaceVersionChildren(versionId, {...input, ingredients}, queryFn);
  // An editable-version save changes what meal detail reads for each
  // member meal, so advance those meals' updated_at (their ETag token,
  // #384) inside this same transaction (#394) — the metadata-only path
  // through saveRecipeMetadata does the same.
  await touchMealsForRecipe(recipeId, queryFn);
  return versionId;
};

const saveRecipe = async (
  opts: SaveRecipeFromInputOptions,
  queryFn: QueryFn,
): Promise<CreateRecipeResult> => {
  // #1078: edit/version saves through this layer get the same
  // deterministic matcher pass (the create branch applies it inside
  // createLineageWithVersion, which saveNewRecipeFromInput also uses).
  const input = withDeterministicIngredientLinks(opts.input);
  if (opts.versionId) {
    if (!opts.recipeId) {
      throw new RecipeNotFoundError();
    }
    await updateExistingVersion(
      opts.recipeId,
      opts.versionId,
      input,
      queryFn,
      opts.userId,
      opts.preserveInstructionsReworded ?? false,
    );
    return {recipeId: opts.recipeId, versionId: opts.versionId};
  }
  return createLineageWithVersion({
    input,
    userId: opts.userId,
    createdVia: opts.createdVia ?? 'manual',
    queryFn,
    provenanceDetail: opts.provenanceDetail,
    provenanceAuthor: opts.provenanceAuthor,
    versionChangeSummary: opts.versionChangeSummary,
    instructionsReworded: opts.instructionsReworded,
  });
};

export const saveRecipeFromInput = async (
  opts: SaveRecipeFromInputOptions,
  queryFn: QueryFn,
): Promise<RecipeDetail> => {
  const ids = await runTransactional(queryFn, q => saveRecipe(opts, q));
  scheduleNutritionRefresh(ids.versionId, queryFn);
  // A saved recipe may itself be a component (#1063): its parents'
  // nutrition was computed from the old version and must not go stale.
  scheduleReferencingParentsNutritionPending(ids.recipeId, queryFn);
  const detail = await queryFn(GET_RECIPE_DETAIL_SQL, [
    ids.recipeId,
    opts.userId,
  ]);
  const row = detail.rows[0];
  if (!row) {
    throw new RecipeNotFoundError();
  }
  return mapRowToRecipeDetail(
    row as Parameters<typeof mapRowToRecipeDetail>[0],
  );
};

type SaveRecipeContentAsNewVersionOptions = {
  userId: string;
  input: RecipeInput;
  recipeId: string;
  /** The currently active version the new version is derived from. */
  versionId: string;
  /** Stored tips carried onto the new version when the input omits them. */
  fallbackTips?: string[];
  /** Change summary recorded on the new version (e.g. the DQ linking apply, #1081). */
  changeSummary?: string | null;
  /**
   * The new version's text IS the accepted/applied rewording
   * (#1081): stamp `instructions_reworded_at` instead of clearing
   * it. Hand edits leave this unset and clear the timestamp.
   */
  markInstructionsReworded?: boolean;
  /** Neither instructions nor ingredients changed (#1081 trigger condition): preserve the reworded timestamp. */
  preserveInstructionsReworded?: boolean;
};

/**
 * Transparent versioning for a content edit of the active version
 * (#1106, per the #610 simplified model): the submitted content is
 * written to a NEW version derived from the active one — the same
 * branching path editVersionContent uses when it names the active
 * version — and the new version becomes the recipe's current version
 * in the same transaction. The old version is never modified, so it
 * stays restorable from history. No draft step, no lock.
 */
export const saveRecipeContentAsNewVersion = async (
  opts: SaveRecipeContentAsNewVersionOptions,
  queryFn: QueryFn,
): Promise<RecipeDetail> => {
  const input = withDeterministicIngredientLinks({
    ...opts.input,
    tips: opts.input.tips ?? opts.fallbackTips,
  });
  const newVersionId = await runTransactional(queryFn, async q => {
    const versionNumber = await getNextVersionNumber(opts.recipeId, q);
    const created = await insertVersion(
      buildVersionOptions({
        input,
        recipeId: opts.recipeId,
        versionNumber,
        createdVia: 'tweak_manual',
        extras: {
          derivedFromVersionId: opts.versionId,
          changeSummary: opts.changeSummary ?? null,
        },
      }),
      q,
    );
    const createdId = created.rows[0]?.id;
    if (!createdId) {
      throw new Error('Failed to create version');
    }
    const prepared = await prepareComponentReferenceRows(
      opts.recipeId,
      input.ingredients,
      opts.userId,
      q,
    );
    // #1274: the new version's ingredients need fresh IDs — the
    // input carries the source version's IDs, whose rows still
    // exist, so re-inserting them violates ingredients_pkey.
    // References are remapped to the fresh IDs in the same pass.
    const {ingredients, instructions} = remapIngredientIdsForNewVersion(
      prepared,
      input.instructions,
    );
    await insertIngredients(createdId, ingredients, q);
    await insertInstructions(createdId, instructions, q);
    await linkTags(createdId, input.tagIds, q);
    await setActiveVersion(opts.recipeId, createdId, q);
    // #1081: a new-version content save either applies an accepted
    // rewording (stamp the reworded state) or is a hand edit (clear
    // it — the new text is no longer the reworded text). A save that
    // changed neither instructions nor ingredients preserves it.
    if (opts.markInstructionsReworded) {
      await q(SET_INSTRUCTIONS_REWORDED_AT_SQL, [opts.recipeId]);
    } else if (!opts.preserveInstructionsReworded) {
      await q(CLEAR_INSTRUCTIONS_REWORDED_AT_SQL, [opts.recipeId]);
    }
    await updateRecipeSlug(
      opts.recipeId,
      slugifyRecipeTitle(input.title),
      q,
    );
    await incrementContentRevision(opts.recipeId, q);
    await touchMealsForRecipe(opts.recipeId, q);
    return createdId;
  });
  scheduleNutritionRefresh(newVersionId, queryFn);
  scheduleReferencingParentsNutritionPending(opts.recipeId, queryFn);
  const detail = await queryFn(GET_RECIPE_DETAIL_SQL, [
    opts.recipeId,
    opts.userId,
  ]);
  const row = detail.rows[0];
  if (!row) {
    throw new RecipeNotFoundError();
  }
  return mapRowToRecipeDetail(
    row as Parameters<typeof mapRowToRecipeDetail>[0],
  );
};

export const saveNewRecipeFromInput = async (
  opts: Omit<SaveRecipeFromInputOptions, 'recipeId' | 'versionId'> & {
    createdVia: VersionCreatedVia;
  },
  queryFn: QueryFn,
): Promise<
  CreateRecipeResult & {recipe: RecipeDetail; warnings: RecipeWarning[]}
> => {
  // #1068: imports run the warning computation on the candidate
  // recipe BEFORE save — collective mentions are repaired pre-save
  // inside finalize, and the warnings that remain are returned so the
  // import routes can surface them in the response. Non-import
  // creation paths skip this entirely.
  const isImport = isImportCreatedVia(opts.createdVia);
  const finalized = isImport
    ? await finalizeImportedRecipeInput(opts.input)
    : null;
  const effectiveInput = finalized ? finalized.input : opts.input;
  const ids = await runTransactional(queryFn, q =>
    createLineageWithVersion({
      input: effectiveInput,
      userId: opts.userId,
      createdVia: opts.createdVia,
      queryFn: q,
      provenanceDetail: opts.provenanceDetail,
      provenanceAuthor: opts.provenanceAuthor,
      versionChangeSummary: opts.versionChangeSummary,
      instructionsReworded: opts.instructionsReworded,
    }),
  );
  scheduleNutritionRefresh(ids.versionId, queryFn);
  const detail = await queryFn(GET_RECIPE_DETAIL_SQL, [
    ids.recipeId,
    opts.userId,
  ]);
  const row = detail.rows[0];
  if (!row) {
    throw new RecipeNotFoundError();
  }
  let recipe = mapRowToRecipeDetail(
    row as Parameters<typeof mapRowToRecipeDetail>[0],
  );
  // #1078: imports get ONE automatic AI linking pass on top of the
  // deterministic matcher links the save already wrote. It runs after
  // the save has committed and never fails the import (the helper
  // swallows failures, and linkIngredientsWithAi itself falls back to
  // a matcher-only proposal on AI-layer failures, #1077). On success
  // the detail is re-read so the response carries the persisted links.
  // #1068: when the finalize pass already ran that one AI pass
  // pre-save (collective repair), its proposal is persisted here
  // instead of calling the AI a second time; when finalize's pass
  // failed, the matcher links stay — no second call either way.
  if (isImportCreatedVia(opts.createdVia)) {
    const applied = finalized?.aiLinkPassRan
      ? finalized.proposal
        ? await applyAiIngredientLinkProposal(
            recipe,
            finalized.proposal,
            queryFn,
          )
        : false
      : await applyImportAiIngredientLinks(recipe, queryFn);
    if (applied) {
      const refreshed = await queryFn(GET_RECIPE_DETAIL_SQL, [
        ids.recipeId,
        opts.userId,
      ]);
      const refreshedRow = refreshed.rows[0];
      if (refreshedRow) {
        recipe = mapRowToRecipeDetail(
          refreshedRow as Parameters<typeof mapRowToRecipeDetail>[0],
        );
      }
    }
  }
  // #535: fire the auto-image trigger from the shared save layer so every
  // new-recipe path is covered in one place — import URL/text/image, AI
  // create-session saves, bulk import, and manual/MCP create (createRecipe
  // no longer schedules separately). Best-effort and deferred, mirroring
  // scheduleNutritionRefresh above; the scheduler itself skips recipes
  // that already carry an image. Callers without a supabaseUid (internal
  // saves) simply don't schedule.
  if (opts.supabaseUid && !recipe.imageUrl) {
    scheduleAutoGenerateRecipeImage(
      {
        userId: opts.userId,
        supabaseUid: opts.supabaseUid,
        recipe: autoImageContextFromDetail(recipe),
      },
      queryFn,
    );
  }
  // #1068: surface the warnings of the recipe AS SAVED (post repair,
  // post linking) — exactly the set view time will compute — so the
  // import response can show them at import time.
  const warnings = isImport ? warningsForDetail(recipe) : [];
  return {...ids, recipe, warnings};
};
