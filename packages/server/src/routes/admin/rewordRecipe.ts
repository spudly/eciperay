import type {Response} from 'express';
import {z} from 'zod';

import {runTransactional} from '../../db/withTransaction.js';
import {query as defaultQuery} from '../../db/query.js';
import {
  consumeAiCall,
  quotaExhaustedBody,
  refundAiCall,
} from '../../lib/aiMetering.js';
import {getParam} from '../../lib/getParam.js';
import {resolveEntitlement} from '../../lib/plans.js';
import {loadReferenceWeightsForImport} from '../../lib/importReferenceWeights.js';
import {scheduleFixupNutritionCoverage} from '../../lib/nutrition/fixupCoverage.js';
import {prepareImportedRecipeInput} from '../../lib/prepareImportedRecipeInput.js';
import {RecipeImportError} from '../../lib/recipeImportToInput.js';
import {
  ADMIN_REWORD_CHANGE_SUMMARY,
  rewordRecipeContent,
} from '../../lib/rewordRecipe.js';
import type {AuthedRequest} from '../../middleware/requireAuth.js';
import {insertIngredients, insertInstructions, linkTags} from '../recipes/queries.js';
import {
  buildVersionOptions,
  getNextVersionNumber,
  insertVersion,
  setActiveVersion,
} from '../recipes/versionQueries.js';

import {loadAdminRecipeContext} from './shared.js';

type QueryFn = typeof defaultQuery;

/**
 * POST /admin/data-quality/:recipeId/reword (#831): AI-reword the
 * recipe's description + instructions through the tweak-ai machinery
 * pattern (same model, parse, and prepare pipeline as
 * `tweakVersionWithAi`), landing as a NEW recipe version through the
 * normal versioning flow — never an in-place overwrite.
 *
 * Offered on PRIVATE recipes only (Stephen's 2026-12-03 answer):
 * rewording happens while a recipe is still private, before it can
 * be made public. Metering/entitlement resolve against the recipe's
 * OWNER, as with the image backfill flow.
 */
export const adminRewordRecipe = async (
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
  const {detail, ownerId} = context;
  if (detail.visibility !== 'private') {
    res.status(400).json({
      error: 'AI reword is only offered on private recipes',
    });
    return;
  }

  const entitlement = await resolveEntitlement(ownerId, queryFn);
  const quota = await consumeAiCall(ownerId, entitlement.plan, queryFn, {
    unlimited: entitlement.unlimited,
  });
  if (!quota.ok) {
    res
      .status(402)
      .json(quotaExhaustedBody('ai_quota_exhausted', quota.used, quota.limit));
    return;
  }

  let input;
  try {
    const parsed = await rewordRecipeContent({
      title: detail.title,
      description: detail.description,
      servings: detail.servings,
      prepTimeMin: detail.prepTimeMin,
      cookTimeMin: detail.cookTimeMin,
      totalTimeMin: detail.totalTimeMin,
      ingredients: detail.ingredients,
      instructions: detail.instructions,
    });
    // #1384: this normalization pass loads the DB reference-weight
    // store itself (prepare adds no query of its own) so a
    // quantity-less garnish line gets its default here too.
    const referenceWeights = await loadReferenceWeightsForImport(
      parsed.ingredients,
      queryFn,
    );
    const prepared = await prepareImportedRecipeInput({
      recipe: {
        ...parsed,
        totalTimeMin: parsed.totalTimeMin ?? null,
        sourceUrl: detail.sourceUrl ?? null,
      },
      userId: ownerId,
      queryFn,
      options: {sourceUrl: detail.sourceUrl ?? undefined, referenceWeights},
    });
    input = {
      ...prepared,
      imageUrl: detail.imageUrl,
      /* c8 ignore next -- loadAdminRecipeContext's detail comes from mapRowToRecipeDetail, which always coerces tips to an array, so the ?? [] fallback is defensive only (#845) */
      tips: detail.tips ?? [],
      tagIds: detail.tags.map(tag => tag.id),
    };
  } catch (error) {
    await refundAiCall(ownerId, queryFn, quota.periodStart);
    if (error instanceof RecipeImportError) {
      res.status(422).json({error: error.message});
      return;
    }
    throw error;
  }

  const changeSummary = ADMIN_REWORD_CHANGE_SUMMARY;
  const newVersionId = await runTransactional(queryFn, async q => {
    const versionNumber = await getNextVersionNumber(recipeId, q);
    const version = await insertVersion(
      buildVersionOptions({
        input,
        recipeId,
        versionNumber,
        createdVia: 'tweak_ai',
        extras: {changeSummary, derivedFromVersionId: detail.versionId},
      }),
      q,
    );
    const id = version.rows[0]?.id;
    if (!id) {
      throw new Error('Failed to create version');
    }
    await insertIngredients(id, input.ingredients, q);
    await insertInstructions(id, input.instructions, q);
    await linkTags(id, input.tagIds, q);
    // The admin action APPLIES the reword (unlike the owner tweak
    // flow, where the author reviews a draft first): the new version
    // becomes active, and the original text stays preserved in the
    // previous version — nothing is overwritten in place.
    await setActiveVersion(recipeId, id, q);
    return id;
  });

  // #1386: this reword/normalization pass creates a new version with
  // ingredients the prepare pipeline may have re-quantified or
  // renamed — it must run the ONE shared coverage resolution for
  // that version, like an import save does. Without it the reworded
  // version carried no recomputed nutrition at all, so a coverage
  // loss (or gain) from the pass was silent.
  scheduleFixupNutritionCoverage(newVersionId, queryFn);

  res.status(201).json({recipeId, outcome: 'reworded', versionId: newVersionId});
};
