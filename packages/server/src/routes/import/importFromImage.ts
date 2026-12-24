import type {Response} from 'express';
import type {z} from 'zod';

import {query as defaultQuery} from '../../db/query.js';
import {
  consumeAiCall,
  quotaExhaustedBody,
  refundAiCall,
} from '../../lib/aiMetering.js';
import type {EntitledRequest} from '../../middleware/loadEntitlement.js';
import {anthropic, SONNET} from '../../lib/anthropic.js';
import {RecipeImportError} from '../../lib/recipeImportToInput.js';
import {loadReferenceWeightsForImport} from '../../lib/importReferenceWeights.js';
import {prepareImportedRecipeInput} from '../../lib/prepareImportedRecipeInput.js';
import {logDroppedSourceTagNames} from '../../lib/resolveSourceTagIds.js';
import {saveNewRecipeFromInput} from '../../lib/saveRecipeFromInput.js';
import {
  ImportImageSchema,
  RecipeImportSchema,
  parseAiJson,
  validate,
} from '../../lib/schemas.js';
import {AiResponseParseError} from '../../lib/validate.js';
import {
  IMPORT_REWORD_CHANGE_SUMMARY,
  IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
  tryRewordImportedRecipe,
} from '../../lib/rewordRecipe.js';

import {respondIfDuplicateImport} from './respondIfDuplicateImport.js';

type QueryFn = typeof defaultQuery;

const SYSTEM_PROMPT = `You are a recipe OCR parser. Extract the recipe from the image and return
ONLY valid JSON (no markdown). For "description", describe the dish itself in your
own words or use null — never transcribe stories, personal references, or other
narrative prose printed around the recipe:
{
  "title": string,
  "description": string | null,
  "servings": number,
  "prepTimeMin": number | null,
  "cookTimeMin": number | null,
  "totalTimeMin": number | null,
  "ingredients": [{"sortOrder": number, "name": string, "quantity": number|null, "unit": string|null, "notes": string|null, "isOptional": false}],
  "instructions": [{"stepNumber": number, "body": string}]
}`;

type MediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

const buildImageMessage = (imageBase64: string, mediaType: MediaType) => ({
  role: 'user' as const,
  content: [
    {
      type: 'image' as const,
      source: {
        type: 'base64' as const,
        media_type: mediaType,
        data: imageBase64,
      },
    },
  ],
});

const callClaudeVision = (imageBase64: string, mediaType: MediaType) =>
  anthropic.messages.create({
    model: SONNET,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [buildImageMessage(imageBase64, mediaType)],
  });

const extractText = (
  content: {type: string; text?: string} | undefined,
): string => {
  /* c8 ignore next 3 -- Claude returns non-text blocks only on API errors */
  if (content?.type !== 'text' || !content.text) {
    throw new Error('Unexpected Claude response type');
  }
  return content.text;
};

export const importFromImage = async (
  req: EntitledRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const body = validate(ImportImageSchema, req, res);
  if (!body.ok) {
    return;
  }
  const {imageBase64, mediaType = 'image/jpeg'} = body.data;
  const quota = await consumeAiCall(req.userId, req.entitlement.plan, queryFn, {
    unlimited: req.entitlement.unlimited,
  });
  if (!quota.ok) {
    res
      .status(402)
      .json(quotaExhaustedBody('ai_quota_exhausted', quota.used, quota.limit));
    return;
  }
  let parsed: z.infer<typeof RecipeImportSchema>;
  try {
    const message = await callClaudeVision(imageBase64, mediaType);
    // Extraction and parsing are inside the refunded scope: a successful
    // transport carrying a non-text block or malformed JSON must not burn
    // quota.
    const text = extractText(message.content[0]);
    parsed = parseAiJson(RecipeImportSchema, text);
  } catch (error) {
    await refundAiCall(req.userId, queryFn, quota.periodStart);
    // A parse failure means no recipe could be read from the image —
    // say so in the own-the-fault voice instead of the global handler's
    // 'AI service error', which is reserved for genuine provider
    // failures (#537, mirroring the URL route's #297 mapping).
    if (error instanceof AiResponseParseError) {
      res
        .status(422)
        .json({error: "Sorry, we couldn't find a recipe in that image."});
      return;
    }
    throw error;
  }
  try {
    let droppedSourceTagNames: string[] = [];
    // #970: reword at import time, before anything is saved. On
    // failure the import still completes, but private and flagged
    // for the Data Quality queue — never public with verbatim text.
    const rewordAttempt = await tryRewordImportedRecipe({
      ...parsed,
      totalTimeMin: parsed.totalTimeMin ?? null,
      sourceUrl: parsed.sourceUrl ?? null,
    });
    // #1384: load the DB reference-weight store here (the route
    // sequences its queries; prepare adds none of its own) so a
    // quantity-less garnish line gets its default at import.
    const referenceWeights = await loadReferenceWeightsForImport(
      rewordAttempt.recipe.ingredients,
      queryFn,
    );
    const preparedInput = await prepareImportedRecipeInput({
      recipe: rewordAttempt.recipe,
      userId: req.userId,
      queryFn,
      options: {referenceWeights},
      onDroppedSourceTagNames: names => {
        droppedSourceTagNames = names;
      },
      // #609 tranche 2: a photographed recipe can carry the source's
      // narrative prose in its description; it is rewritten or
      // dropped, never saved verbatim.
      cleanDescription: true,
    });
    const input = rewordAttempt.reworded
      ? preparedInput
      : {...preparedInput, visibility: 'private' as const};
    // Duplicate warning (#296), same as the text import path: the
    // successful parse stays charged (no refund on the duplicate path),
    // so repeated duplicate imports cannot bypass the AI quota.
    if (
      await respondIfDuplicateImport(res, {
        userId: req.userId,
        input,
        allowDuplicate: body.data.allowDuplicate,
        queryFn,
      })
    ) {
      return;
    }
    const {recipeId, versionId, recipe, warnings} =
      await saveNewRecipeFromInput(
      {
        userId: req.userId,
        supabaseUid: req.supabaseUid,
        input,
        createdVia: 'import_image',
        // #970: reword outcome recorded on the first version; a
        // failed reword's summary flags it for the Data Quality queue.
        versionChangeSummary: rewordAttempt.reworded
          ? IMPORT_REWORD_CHANGE_SUMMARY
          : IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
          instructionsReworded: rewordAttempt.reworded,
      },
      queryFn,
    );
    logDroppedSourceTagNames(recipeId, droppedSourceTagNames);
    // #1068: pre-save warnings (post repair) ride the import response.
    res.status(201).json({...recipe, recipeId, versionId, warnings});
  } catch (error) {
    if (error instanceof RecipeImportError) {
      res.status(422).json({error: error.message});
      return;
    }
    throw error;
  }
};
