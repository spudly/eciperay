import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {quotaExhaustedBody, withRecipeCap} from '../../lib/aiMetering.js';
import type {EntitledRequest} from '../../middleware/loadEntitlement.js';
import {
  RecipeProvenanceError,
  resolveExplicitProvenance,
} from '../../lib/recipeProvenance.js';
import {saveNewRecipeFromInput} from '../../lib/saveRecipeFromInput.js';
import {RecipeInputSchema, validate} from '../../lib/schemas.js';

type QueryFn = typeof defaultQuery;

export const createRecipe = async (
  req: EntitledRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const body = validate(RecipeInputSchema, req, res);
  if (!body.ok) {
    return;
  }
  // Caller-declared provenance (#609 tranche 3, MCP create): validate it
  // here so a bad detail is a 400, not a failed save inside the cap
  // transaction. The save path re-resolves and persists it.
  if (body.data.provenance) {
    try {
      resolveExplicitProvenance(
        {
          source: body.data.provenance.source,
          detail: body.data.provenance.detail ?? null,
        },
        body.data,
      );
    } catch (error) {
      if (error instanceof RecipeProvenanceError) {
        res.status(400).json({error: error.message});
        return;
        /* c8 ignore start -- resolveExplicitProvenance throws only RecipeProvenanceError for schema-valid input; the rethrow below guards against unexpected resolver failures */
      }
      throw error;
    }
    /* c8 ignore stop */
  }
  // Free plan is capped at 50 recipes. Downgraded users keep everything —
  // creation 402s until they are back under the cap. The check and the
  // insert share a transaction (see withRecipeCap) so concurrent requests
  // can't race past the limit.
  const result = await withRecipeCap(
    req.userId,
    req.entitlement.plan,
    queryFn,
    async q => {
      const {recipeId, versionId, recipe} = await saveNewRecipeFromInput(
        {
          userId: req.userId,
          supabaseUid: req.supabaseUid,
          input: body.data,
          createdVia: 'manual',
        },
        q,
      );
      return {recipeId, versionId, recipe};
    },
  );
  if (!result.ok) {
    res
      .status(402)
      .json(quotaExhaustedBody('recipe_limit', result.used, result.limit));
    return;
  }
  const {recipeId, versionId, recipe} = result.value;
  // #407/#535: a recipe saved without an image gets one generated for it,
  // async and best-effort — saveNewRecipeFromInput schedules the trigger
  // from the shared save layer, so the save response never waits on or
  // fails because of generation.
  res.status(201).json({...recipe, recipeId, versionId});
};
