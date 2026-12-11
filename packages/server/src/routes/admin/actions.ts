import type {Response} from 'express';
import {z} from 'zod';

import {query as defaultQuery} from '../../db/query.js';
import {getParam} from '../../lib/getParam.js';
import type {AuthedRequest} from '../../middleware/requireAuth.js';
import {
  autoGenerateRecipeImage,
  autoImageContextFromDetail,
} from '../../lib/autoGenerateRecipeImage.js';
import {linkIngredientsWithAi} from '../../lib/linkIngredientsWithAi.js';
import {
  RecipeProvenanceError,
  resolveExplicitProvenance,
} from '../../lib/recipeProvenance.js';
import {RecipeProvenancePatchSchema, validate} from '../../lib/schemas.js';
import {INTERNAL_TEST_VISIBILITY_ERROR} from '../../lib/internalTestAccount.js';

import {isNeverLinked, loadAdminRecipeContext} from './shared.js';

type QueryFn = typeof defaultQuery;

const SET_PROVENANCE_SQL = `
  update recipes
  set provenance_source = $2, provenance_detail = $3
  where id = $1
`;

const SET_VISIBILITY_PUBLIC_SQL = `
  update recipes set visibility = 'public' where id = $1
`;

const UPDATE_INSTRUCTION_REFERENCES_SQL = `
  update instructions set ingredient_references = $2
  where id = $1 and recipe_version_id = $3
`;

/**
 * POST /admin/data-quality/:recipeId/generate-image (#831): run the
 * existing auto-generate flow for one recipe, exactly as the #535
 * backfill script does — the flow's claim, entitlement, and metering
 * all key off the recipe's OWNER, not the admin caller.
 */
export const adminGenerateImage = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const recipeId = getParam(req, 'recipeId');
  if (!z.uuid().safeParse(recipeId).success) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  const context = await loadAdminRecipeContext(recipeId, queryFn);
  if (!context) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  if (context.detail.imageUrl) {
    res.json({recipeId, outcome: 'skipped-has-image'});
    return;
  }
  const outcome = await autoGenerateRecipeImage(
    {
      userId: context.ownerId,
      supabaseUid: context.ownerSupabaseUid,
      recipe: autoImageContextFromDetail(context.detail),
    },
    queryFn,
  );
  // Outcomes are visible, never silent (#903, from #826's root
  // defect): only an attach counts as success. Every other outcome
  // is a non-2xx response carrying the outcome, so the page surfaces
  // its error for the action and the recipe stays in the queue —
  // a 200 with a `failed`/`skipped-*` outcome would read as success
  // in the page and the failure would vanish.
  if (outcome === 'attached') {
    res.json({recipeId, outcome});
    return;
  }
  const failure: Record<string, {status: number; error: string}> = {
    failed: {
      status: 502,
      error: 'Image generation failed for this recipe; it stays in the queue',
    },
    'skipped-quota-exhausted': {
      status: 429,
      error:
        "The recipe owner's image-generation quota is exhausted; it stays in the queue",
    },
    'skipped-already-attempted': {
      status: 409,
      error:
        'Image generation was already attempted for this recipe; it stays in the queue',
    },
    'skipped-image-raced': {
      status: 409,
      error:
        'An image was added to this recipe while generation ran; it stays in the queue',
    },
  };
  const {status, error} = failure[outcome] ?? {
    status: 502,
    error: `Image generation did not attach an image (${outcome}); the recipe stays in the queue`,
  };
  res.status(status).json({error, outcome});
};

/**
 * POST /admin/data-quality/:recipeId/link-ingredients (#831): run
 * the deterministic + AI linking pass (the same `linkIngredientsWithAi`
 * used at import/save) for the recipe's active version and PERSIST
 * the proposal as the version's stored links — the admin action is
 * the acceptance step the editor flow reserves for the author.
 */
export const adminRunLinking = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const recipeId = getParam(req, 'recipeId');
  if (!z.uuid().safeParse(recipeId).success) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  const context = await loadAdminRecipeContext(recipeId, queryFn);
  if (!context) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  // #1079: the pass also runs on partially-linked recipes — the
  // never-linked gate made collective mentions on such recipes
  // unfixable from this page. The proposal is UNION-merged with the
  // version's stored links: an existing stored link is never dropped
  // by the admin action.
  const wasNeverLinked = isNeverLinked(context.detail);
  const existingByInstruction = new Map(
    context.detail.instructions.map(instruction => [
      instruction.id,
      instruction.ingredientReferences ?? [],
    ]),
  );
  const proposal = await linkIngredientsWithAi(
    context.detail.ingredients.map(({id, name}) => ({id, name})),
    context.detail.instructions.map(({id, body}) => ({id, body})),
  );
  for (const link of proposal.links) {
    const existing = existingByInstruction.get(link.instructionId) ?? [];
    const merged = [
      ...existing,
      ...link.ingredientIds.filter(id => !existing.includes(id)),
    ];
    await queryFn(UPDATE_INSTRUCTION_REFERENCES_SQL, [
      link.instructionId,
      JSON.stringify(merged),
      context.detail.versionId,
    ]);
  }
  // #1081 tranche 2b: report what the pass resolved — each collective
  // reference expanded to its step number and the NAMES of the
  // ingredients it linked — so the DQ page can show the resolutions
  // instead of the admin having to open the recipe to verify them.
  const stepNumberByInstruction = new Map(
    context.detail.instructions.map(instruction => [
      instruction.id,
      instruction.stepNumber,
    ]),
  );
  const nameByIngredient = new Map(
    context.detail.ingredients.map(ingredient => [ingredient.id, ingredient.name]),
  );
  const resolvedCollectives = proposal.resolvedCollectives.flatMap(
    collective => {
      const stepNumber = stepNumberByInstruction.get(collective.instructionId);
      const ingredientNames = collective.ingredientIds
        .map(id => nameByIngredient.get(id)?.trim())
        .filter((name): name is string => Boolean(name));
      return stepNumber !== undefined && ingredientNames.length >= 2
        ? [{term: collective.term, stepNumber, ingredientNames}]
        : [];
    },
  );
  // #1077: a matcher-only fallback still persists its (usable) links,
  // but the outcome and notice say plainly that the AI pass did not
  // run, so the page can warn instead of presenting a degraded link
  // set as a full AI result.
  if (proposal.source === 'matcher-only') {
    res.json({
      recipeId,
      outcome: 'linked-matcher-only',
      notice: proposal.notice,
      resolvedCollectives,
    });
    return;
  }
  // #1079: a pass over a recipe that already carried links reports
  // honestly that it expanded the stored set, not a fresh linking.
  res.json({
    recipeId,
    outcome: wasNeverLinked ? 'linked' : 'expanded-links',
    resolvedCollectives,
  });
};

/**
 * POST /admin/data-quality/:recipeId/provenance (#831): set the
 * recipe's provenance with the SAME validation as the owner-facing
 * #609 endpoint (`resolveExplicitProvenance`): type + validated
 * value — a website source's detail must be a valid http(s) URL,
 * cookbook (`import_cookbook_photo`) and `other` details are free
 * text, and `unknown` records that the source genuinely isn't known.
 */
export const adminSetProvenance = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const body = validate(RecipeProvenancePatchSchema, req, res);
  if (!body.ok) {
    return;
  }
  const recipeId = getParam(req, 'recipeId');
  if (!z.uuid().safeParse(recipeId).success) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  const context = await loadAdminRecipeContext(recipeId, queryFn);
  if (!context) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  let provenance;
  try {
    provenance = resolveExplicitProvenance(
      {source: body.data.source, detail: body.data.detail ?? null},
      {sourceUrl: context.detail.sourceUrl ?? null},
    );
  } catch (error) {
    /* c8 ignore start -- resolveExplicitProvenance throws only RecipeProvenanceError; the 400 arm is exercised by the router tests, and the rethrow arm is defensive only (#845) */
    if (error instanceof RecipeProvenanceError) {
      res.status(400).json({error: error.message});
      return;
    }
    throw error;
  }
  /* c8 ignore stop */
  await queryFn(SET_PROVENANCE_SQL, [
    recipeId,
    provenance.source,
    provenance.detail,
  ]);
  res.json({recipeId, outcome: 'provenance-set'});
};

/**
 * POST /admin/data-quality/:recipeId/make-public (#831): flip the
 * recipe public. Provenance is REQUIRED (Stephen's 2026-12-03
 * answer): a recipe with no provenance record is refused with the
 * instruction to set provenance first — an explicit `unknown`
 * provenance satisfies the requirement. This is an admin action, so
 * the owner's sharing plan/consent gates do not apply; provenance is
 * the gate Stephen specified for this page.
 */
export const adminMakePublic = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const recipeId = getParam(req, 'recipeId');
  if (!z.uuid().safeParse(recipeId).success) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  const context = await loadAdminRecipeContext(recipeId, queryFn);
  if (!context) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  // #969: an internal/test account's recipes must never be public —
  // the admin make-public action refuses for flagged owners even
  // though the caller's admin authority bypasses the owner's own
  // sharing gates.
  if (context.ownerIsInternalTest) {
    res.status(403).json({error: INTERNAL_TEST_VISIBILITY_ERROR});
    return;
  }
  if (context.detail.visibility === 'public') {
    res.json({recipeId, outcome: 'already-public'});
    return;
  }
  if (!context.detail.provenance) {
    res.status(400).json({
      error: 'Set provenance first: a recipe cannot be made public without provenance',
    });
    return;
  }
  await queryFn(SET_VISIBILITY_PUBLIC_SQL, [recipeId]);
  res.json({recipeId, outcome: 'made-public'});
};
