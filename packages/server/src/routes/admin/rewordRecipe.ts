import type {Response} from 'express';
import {z} from 'zod';

import {runTransactional} from '../../db/withTransaction.js';
import {query as defaultQuery} from '../../db/query.js';
import {
  consumeAiCall,
  quotaExhaustedBody,
  refundAiCall,
} from '../../lib/aiMetering.js';
import {anthropic, SONNET} from '../../lib/anthropic.js';
import {getParam} from '../../lib/getParam.js';
import {resolveEntitlement} from '../../lib/plans.js';
import {prepareImportedRecipeInput} from '../../lib/prepareImportedRecipeInput.js';
import {RecipeImportError} from '../../lib/recipeImportToInput.js';
import {RecipeImportSchema, parseAiJson} from '../../lib/schemas.js';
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

const REWORD_SYSTEM = `You are a culinary editor. Rewrite the given recipe's description and instruction text in entirely fresh wording — the goal is that no sentence of the original prose survives — while preserving the dish exactly: same title, servings, times, ingredients (names, quantities, units, notes) and the same cooking steps in the same order with the same actions, temperatures, and durations. Produce a complete recipe as JSON only (no markdown):
{
  "title": string,
  "description": string | null,
  "servings": number,
  "prepTimeMin": number | null,
  "cookTimeMin": number | null,
  "totalTimeMin": number | null,
  "ingredients": [{"sortOrder": number, "name": string, "quantity": number|null, "unit": string|null, "notes": string|null, "isOptional": false}],
  "instructions": [{"stepNumber": number, "body": string}]
}
Number ingredients with sortOrder starting at 0 and steps starting at 1.`;

const REWORD_INSTRUCTION =
  'Reword this recipe\'s description and instructions in your own words to avoid reproducing the source text (copyright avoidance, #831). Keep every ingredient, quantity, and cooking action identical in substance.';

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
    const response = await anthropic.messages.create({
      model: SONNET,
      max_tokens: 4096,
      system: REWORD_SYSTEM,
      messages: [
        {
          role: 'user',
          content: `Recipe:\n${JSON.stringify({
            title: detail.title,
            description: detail.description,
            servings: detail.servings,
            prepTimeMin: detail.prepTimeMin,
            cookTimeMin: detail.cookTimeMin,
            ingredients: detail.ingredients.map(ingredient => ({
              name: ingredient.name,
              quantity: ingredient.quantity ?? null,
              unit: ingredient.unit ?? null,
              notes: ingredient.notes ?? null,
            })),
            instructions: detail.instructions.map(instruction => ({
              stepNumber: instruction.stepNumber,
              body: instruction.body,
            })),
          })}\n\nRequest: ${REWORD_INSTRUCTION}`,
        },
      ],
    });
    const content = response.content[0];
    /* c8 ignore next 3 -- Claude returns non-text blocks only on API errors */
    if (content?.type !== 'text') {
      throw new Error('Unexpected Claude response');
    }
    const parsed = parseAiJson(RecipeImportSchema, content.text);
    const prepared = await prepareImportedRecipeInput({
      recipe: {
        ...parsed,
        totalTimeMin: parsed.totalTimeMin ?? null,
        sourceUrl: detail.sourceUrl ?? null,
      },
      userId: ownerId,
      queryFn,
      options: {sourceUrl: detail.sourceUrl ?? undefined},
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

  const changeSummary = 'AI reword (admin data quality, #831)';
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

  res.status(201).json({recipeId, outcome: 'reworded', versionId: newVersionId});
};
