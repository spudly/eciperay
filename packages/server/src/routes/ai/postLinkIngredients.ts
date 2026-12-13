import type {Response} from 'express';

import {query as defaultQuery} from '../../db/query.js';
import {
  consumeAiCall,
  quotaExhaustedBody,
  refundAiCall,
} from '../../lib/aiMetering.js';
import {getParam} from '../../lib/getParam.js';
import {linkIngredientsWithAi} from '../../lib/linkIngredientsWithAi.js';
import type {RepairSignal} from '../../lib/repairRecipe.js';
import {reparseRecipeSource} from '../../lib/reparseRecipeSource.js';
import type {EntitledRequest} from '../../middleware/loadEntitlement.js';

const LOAD_PROVENANCE_SQL = `
  select provenance_source from recipes where id = $1
`;

type QueryFn = typeof defaultQuery;

type LinkableIngredient = {id: string; name: string};
type LinkableInstruction = {id: string; body: string};

const isLinkableList = (
  value: unknown,
  key: 'name' | 'body',
): value is {id: string}[] =>
  Array.isArray(value) &&
  value.every(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as {id?: unknown}).id === 'string' &&
      typeof (item as Record<string, unknown>)[key] === 'string',
  );

/**
 * Repair signals supplied by the client (#1083): the editor's
 * deterministic warnings (missing-ingredient / missing-step) ride
 * along so the pass can repair first. Malformed entries are dropped,
 * never fatal — an absent signal list is the pre-#1083 behavior.
 */
const parseRepairSignals = (value: unknown): RepairSignal[] => {
  if (!Array.isArray(value)) return [];
  const signals: RepairSignal[] = [];
  for (const item of value) {
    if (typeof item !== 'object' || item === null) continue;
    const record = item as Record<string, unknown>;
    if (
      record['kind'] === 'missing-ingredient' &&
      typeof record['ingredientName'] === 'string' &&
      record['ingredientName']
    ) {
      signals.push({
        kind: 'missing-ingredient',
        ingredientName: record['ingredientName'],
        ...(typeof record['instructionId'] === 'string'
          ? {instructionId: record['instructionId']}
          : {}),
      });
    } else if (
      record['kind'] === 'missing-step' &&
      typeof record['preparationTerm'] === 'string' &&
      record['preparationTerm']
    ) {
      signals.push({
        kind: 'missing-step',
        preparationTerm: record['preparationTerm'],
        ...(typeof record['ingredientId'] === 'string'
          ? {ingredientId: record['ingredientId']}
          : {}),
        ...(typeof record['ingredientName'] === 'string'
          ? {ingredientName: record['ingredientName']}
          : {}),
        ...(typeof record['instructionId'] === 'string'
          ? {instructionId: record['instructionId']}
          : {}),
      });
    }
  }
  return signals;
};

const parseSourceUrl = (value: unknown): string | undefined =>
  typeof value === 'string' && /^https?:\/\//.test(value) ? value : undefined;

/**
 * POST /recipes/:id/ai/link-ingredients (#643 tranche 2b).
 *
 * Body: {ingredients: [{id, name}], instructions: [{id, body}]} — the
 * version the author is editing, supplied by the client (same shape the
 * editor already holds). Returns the AI linking proposal
 * ({links, unreferencedIngredientIds}); nothing is stored — the author
 * accepts/saves the proposal through the normal version-edit path.
 */
export const postLinkIngredients = async (
  req: EntitledRequest,
  res: Response,
  queryFn: QueryFn = defaultQuery,
) => {
  const body = (req.body ?? {}) as {
    ingredients?: unknown;
    instructions?: unknown;
    repairSignals?: unknown;
    sourceUrl?: unknown;
  };
  if (
    !isLinkableList(body.ingredients, 'name') ||
    !isLinkableList(body.instructions, 'body') ||
    body.ingredients.length === 0 ||
    body.instructions.length === 0
  ) {
    res.status(400).json({
      error: 'Provide non-empty ingredients and instructions arrays',
    });
    return;
  }
  const quota = await consumeAiCall(req.userId, req.entitlement.plan, queryFn, {
    unlimited: req.entitlement.unlimited,
  });
  if (!quota.ok) {
    res
      .status(402)
      .json(quotaExhaustedBody('ai_quota_exhausted', quota.used, quota.limit));
    return;
  }
  try {
    // #1081 provenance guard: an `original` recipe's steps are never
    // reworded — the pass needs the recipe's provenance source to
    // enforce that server-side. A lookup miss leaves it unset (the
    // recipe may be unsaved/new), which permits rewording proposals.
    const provenanceRows = await queryFn(LOAD_PROVENANCE_SQL, [
      getParam(req, 'id'),
    ]);
    const provenanceSource =
      (provenanceRows?.rows[0] as {provenance_source?: string | null} | undefined)
        ?.provenance_source ?? null;
    // #1083: repair runs first in the pass when the client detected
    // missing data — reparse the source URL when one is supplied
    // (imports), then AI completion — and linking/rewording run on
    // the completed recipe.
    const repairSignals = parseRepairSignals(body.repairSignals);
    const sourceUrl = parseSourceUrl(body.sourceUrl);
    const proposal = await linkIngredientsWithAi(
      body.ingredients as LinkableIngredient[],
      body.instructions as LinkableInstruction[],
      {
        provenanceSource,
        ...(repairSignals.length > 0 ? {repairSignals} : {}),
        ...(repairSignals.length > 0 && sourceUrl
          ? {reparseSource: () => reparseRecipeSource(sourceUrl)}
          : {}),
      },
    );
    res.json(proposal);
  } catch (error) {
    await refundAiCall(req.userId, queryFn, quota.periodStart);
    throw error;
  }
};
