import type {Response} from 'express';
import type {RecipeInput} from '@eciperay/types';

import {runTransactional} from '../../db/withTransaction.js';
import {query as defaultQuery} from '../../db/query.js';
import {
  consumeAiCall,
  quotaExhaustedBody,
  refundAiCall,
} from '../../lib/aiMetering.js';
import type {EntitledRequest} from '../../middleware/loadEntitlement.js';
import {anthropic, SONNET} from '../../lib/anthropic.js';
import {buildTweakContext} from '../../lib/buildRecipeContext.js';
import {fetchVersionDetail} from '../../lib/fetchVersionDetail.js';
import {getParam} from '../../lib/getParam.js';
import {loadReferenceWeightsForImport} from '../../lib/importReferenceWeights.js';
import {scheduleFixupNutritionCoverage} from '../../lib/nutrition/fixupCoverage.js';
import {prepareImportedRecipeInput} from '../../lib/prepareImportedRecipeInput.js';
import {
  ingredientsOrInstructionsChanged,
  preserveTweakDescription,
} from '../../lib/preserveTweakDescription.js';
import {fetchRecipeDetail} from '../../lib/recipeQueries.js';
import {RecipeImportError} from '../../lib/recipeImportToInput.js';
import {
  RecipeImportSchema,
  TweakAiSchema,
  parseAiJson,
  validate,
} from '../../lib/schemas.js';
import {mapRowToCookLog} from '../cooks/mapRowToCookLog.js';

import {insertIngredients, insertInstructions, linkTags} from './queries.js';
import {
  buildVersionOptions,
  getNextVersionNumber,
  insertVersion,
} from './versionQueries.js';

type QueryFn = typeof defaultQuery;

const LIST_COOK_LOGS_SQL = `
  select cl.*
  from cook_logs cl
  where cl.recipe_version_id = $1
  order by cl.cooked_at desc
`;

const TWEAK_SYSTEM = `You are a culinary assistant. Given a recipe with cook log feedback and a user request, produce a complete updated recipe as JSON only (no markdown):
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
Respect the user's request while preserving what works. Keep description as an appetizing summary — not a changelog of changes.
Only change the description when ingredients or instructions meaningfully change.
Number ingredients with sortOrder starting at 0 and steps starting at 1.`;

const callClaudeForTweak = async (context: string, prompt: string) => {
  const response = await anthropic.messages.create({
    model: SONNET,
    max_tokens: 4096,
    system: TWEAK_SYSTEM,
    messages: [
      {
        role: 'user',
        content: `Recipe and cook logs:\n${context}\n\nUser request: ${prompt}`,
      },
    ],
  });
  const content = response.content[0];
  /* c8 ignore next 3 -- Claude returns non-text blocks only on API errors */
  if (content?.type !== 'text') {
    throw new Error('Unexpected Claude response');
  }
  return parseAiJson(RecipeImportSchema, content.text);
};

const recipeInputFromTweak = async (
  parsed: Awaited<ReturnType<typeof callClaudeForTweak>>,
  context: {
    activeVersion: NonNullable<Awaited<ReturnType<typeof fetchVersionDetail>>>;
    recipe: RecipeInput;
    userId: string;
    queryFn: QueryFn;
  },
): Promise<RecipeInput> => {
  const contentChanged = ingredientsOrInstructionsChanged(
    context.activeVersion,
    parsed,
  );
  const description = preserveTweakDescription(
    context.activeVersion.description,
    parsed.description,
    contentChanged,
  );
  // #1384: this normalization pass loads the DB reference-weight
  // store itself (prepare adds no query of its own) so a
  // quantity-less garnish line gets its default here too.
  const referenceWeights = await loadReferenceWeightsForImport(
    parsed.ingredients,
    context.queryFn,
  );
  const prepared = await prepareImportedRecipeInput({
    recipe: {
      ...parsed,
      description,
      totalTimeMin: parsed.totalTimeMin ?? null,
      sourceUrl: context.recipe.sourceUrl ?? null,
    },
    userId: context.userId,
    queryFn: context.queryFn,
    options: {
      sourceUrl: context.recipe.sourceUrl ?? undefined,
      referenceWeights,
    },
  });
  return {
    ...prepared,
    imageUrl: context.activeVersion.imageUrl,
    // Tips are authored content the AI tweak does not regenerate (#635):
    // the new version inherits the parent version's list.
    tips: context.activeVersion.tips,
    tagIds: context.activeVersion.tags.map(t => t.id),
  };
};

export const tweakVersionWithAi = async (
  req: EntitledRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const body = validate(TweakAiSchema, req, res);
  if (!body.ok) {
    return;
  }
  const recipeId = getParam(req, 'id');
  const recipe = await fetchRecipeDetail(recipeId, req.userId, queryFn);
  if (!recipe) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }

  const activeVersion = await fetchVersionDetail(
    recipe.versionId,
    recipeId,
    req.userId,
    queryFn,
  );
  if (!activeVersion) {
    res.status(404).json({error: 'Active version not found'});
    return;
  }

  const cookLogResult = await queryFn(LIST_COOK_LOGS_SQL, [recipe.versionId]);
  const cookLogs = cookLogResult.rows.map(row =>
    mapRowToCookLog(row as Parameters<typeof mapRowToCookLog>[0]),
  );

  const quota = await consumeAiCall(req.userId, req.entitlement.plan, queryFn, {
    unlimited: req.entitlement.unlimited,
  });
  if (!quota.ok) {
    res
      .status(402)
      .json(quotaExhaustedBody('ai_quota_exhausted', quota.used, quota.limit));
    return;
  }

  let input;
  try {
    const parsed = await callClaudeForTweak(
      buildTweakContext(activeVersion, cookLogs),
      body.data.prompt,
    );
    input = await recipeInputFromTweak(parsed, {
      activeVersion,
      recipe: {
        title: recipe.title,
        description: recipe.description,
        servings: recipe.servings,
        prepTimeMin: recipe.prepTimeMin,
        cookTimeMin: recipe.cookTimeMin,
        imageUrl: recipe.imageUrl,
        sourceUrl: recipe.sourceUrl,
        ingredients: recipe.ingredients,
        instructions: recipe.instructions,
        tagIds: recipe.tags.map(t => t.id),
      },
      userId: req.userId,
      queryFn,
    });
  } catch (error) {
    await refundAiCall(req.userId, queryFn, quota.periodStart);
    if (error instanceof RecipeImportError) {
      res.status(422).json({error: error.message});
      return;
    }
    throw error;
  }

  const changeSummary = `Tweak: ${body.data.prompt.slice(0, 200)}`;
  const newVersionId = await runTransactional(queryFn, async q => {
    const versionNumber = await getNextVersionNumber(recipeId, q);
    const version = await insertVersion(
      buildVersionOptions({
        input,
        recipeId,
        versionNumber,
        createdVia: 'tweak_ai',
        extras: {changeSummary, derivedFromVersionId: recipe.versionId},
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
    return id;
  });

  // #1386: an AI tweak creates a new version whose ingredients the
  // model may have created, renamed, or re-quantified — run the ONE
  // shared coverage resolution for it, like an import save does, so
  // every changed ingredient is recomputed in the same operation
  // and a rename to a non-matching name surfaces as the stored
  // partial status/disclaimer instead of silently stale nutrition.
  scheduleFixupNutritionCoverage(newVersionId, queryFn);

  const version = await fetchVersionDetail(
    newVersionId,
    recipeId,
    req.userId,
    queryFn,
  );
  if (!version) {
    res.status(500).json({error: 'Failed to fetch created version'});
    return;
  }
  res.status(201).json({versionId: newVersionId, changeSummary, version});
};
