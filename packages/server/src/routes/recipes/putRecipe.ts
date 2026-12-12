import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import type {AuthedRequest} from '../../middleware/requireAuth.js';
import {
  autoImageContextFromDetail,
  scheduleAutoGenerateRecipeImage,
} from '../../lib/autoGenerateRecipeImage.js';
import {fetchVersionDetail} from '../../lib/fetchVersionDetail.js';
import {getParam} from '../../lib/getParam.js';
import {isVersionEditable} from '../../lib/isVersionEditable.js';
import {recipeContentUnchanged} from '../../lib/recipeContentEquals.js';
import {instructionsOrIngredientsChanged} from '../../lib/rewordTrigger.js';
import {
  RecipeNotFoundError,
  saveRecipeContentAsNewVersion,
  saveRecipeFromInput,
} from '../../lib/saveRecipeFromInput.js';
import {saveRecipeMetadata} from '../../lib/saveRecipeMetadata.js';
import {
  RecipeInputSchema,
  RecipeMetadataInputSchema,
  validate,
} from '../../lib/schemas.js';

import {GET_RECIPE_DETAIL_SQL} from './queries.js';

type QueryFn = typeof defaultQuery;

/**
 * Full-recipe save (#1106, per the #610 simplified model): there is
 * no content lock and no draft step on this path.
 *
 * - A save that leaves the content (ingredients, instructions, tips)
 *   untouched is metadata-only and writes in place on the active
 *   version, whatever its role.
 * - A content change on an editable version (a draft with no cook
 *   logs and no children) also writes in place, as before.
 * - Any other content change versions transparently: the content is
 *   written to a new version derived from the active one, which
 *   becomes current in the same transaction; the old version stays
 *   restorable from history.
 */
export const putRecipe = async (
  req: AuthedRequest,
  res: Response,
  queryFn: QueryFn,
) => {
  const body = validate(RecipeInputSchema, req, res);
  if (!body.ok) {
    return;
  }
  const recipeId = getParam(req, 'id');
  const existing = await queryFn(GET_RECIPE_DETAIL_SQL, [recipeId, req.userId]);
  const row = existing.rows[0];
  if (!row) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }
  const versionId = (row as {version_id: string}).version_id;
  const activeVersion = await fetchVersionDetail(
    versionId,
    recipeId,
    req.userId,
    queryFn,
  );
  if (!activeVersion) {
    res.status(404).json({error: 'Recipe not found'});
    return;
  }

  try {
    if (recipeContentUnchanged(activeVersion, body.data)) {
      const metadata = RecipeMetadataInputSchema.safeParse(body.data);
      if (!metadata.success) {
        res.status(400).json({error: metadata.error.message});
        return;
      }
      const detail = await saveRecipeMetadata(
        {userId: req.userId, recipeId, versionId, input: metadata.data},
        queryFn,
      );
      // #407: edit saves of a still-imageless recipe also trigger
      // auto-generation (once per recipe; see autoGenerateRecipeImage).
      scheduleAutoGenerateRecipeImage(
        {
          userId: req.userId,
          supabaseUid: req.supabaseUid,
          recipe: autoImageContextFromDetail(detail),
        },
        queryFn,
      );
      res.json(detail);
      return;
    }

    // #1081 trigger condition: the collective/linking/reword state
    // is disturbed only when instructions or ingredients changed —
    // a content save that changed neither (e.g. tips only) preserves
    // the recipe's instructionsRewordedAt.
    const preserveInstructionsReworded = !instructionsOrIngredientsChanged(
      activeVersion,
      body.data,
    );
    const detail = isVersionEditable(activeVersion)
      ? await saveRecipeFromInput(
          {
            userId: req.userId,
            input: body.data,
            recipeId,
            versionId,
            preserveInstructionsReworded,
          },
          queryFn,
        )
      : await saveRecipeContentAsNewVersion(
          {
            userId: req.userId,
            input: body.data,
            recipeId,
            versionId,
            fallbackTips: activeVersion.tips,
            preserveInstructionsReworded,
          },
          queryFn,
        );
    scheduleAutoGenerateRecipeImage(
      {
        userId: req.userId,
        supabaseUid: req.supabaseUid,
        recipe: autoImageContextFromDetail(detail),
      },
      queryFn,
    );
    res.json(detail);
  } catch (error) {
    if (error instanceof RecipeNotFoundError) {
      res.status(404).json({error: 'Recipe not found'});
      return;
    }
    throw error;
  }
};
