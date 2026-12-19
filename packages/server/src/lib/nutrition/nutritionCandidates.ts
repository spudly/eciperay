/**
 * Persistence for the #1051 below-threshold match candidates
 * (migration 041): the USDA / Open Food Facts entries the lookup
 * found for an ingredient whose stored values are an unconfirmed AI
 * estimate. The data-quality matching-confirmation flow reads them
 * from here; confirming one upgrades the estimate row in place to
 * the candidate's real-source values (the same in-place upgrade the
 * calc-time self-upgrade rule performs in
 * ingredientNutritionCache.ts), and rejecting the set records that
 * the estimate stands.
 *
 * Candidates are a proposal, never data: nothing in this module is
 * read by a nutrition calculation, and a candidate's values reach
 * `ingredient_nutrition` only through an explicit confirmation.
 */

import {query as defaultQuery} from '../../db/query.js';

import type {
  IngredientNutritionProvenance,
  NutritionCandidate,
  NutritionPortion,
  Per100gValues,
  UsdaDataset,
} from './types.js';

type QueryFn = typeof defaultQuery;

export type StoredNutritionCandidate = NutritionCandidate & {id: string};

type CandidateDbRow = {
  id: string;
  provenance: Exclude<IngredientNutritionProvenance, 'ai-estimate'>;
  source_ref: string;
  source_dataset: UsdaDataset | null;
  source_brand: string | null;
  matched_name: string;
  score: number;
  calories_kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fiber_g: number | null;
  fat_g: number | null;
  sodium_mg: number | null;
  sugar_g: number | null;
  portions: unknown;
};

const CANDIDATE_COLUMNS = `
  id, provenance, source_ref, source_dataset, source_brand, matched_name,
  score, calories_kcal, protein_g, carbs_g, fiber_g, fat_g, sodium_mg, sugar_g,
  portions
`;

const INSERT_CANDIDATE_SQL = `
  insert into ingredient_nutrition_candidates (
    nutrition_id, provenance, source_ref, source_dataset, source_brand,
    matched_name, score, calories_kcal, protein_g, carbs_g, fiber_g,
    fat_g, sodium_mg, sugar_g, portions
  ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
  on conflict (nutrition_id, provenance, source_ref) do nothing
`;

const DELETE_CANDIDATES_SQL = `
  delete from ingredient_nutrition_candidates where nutrition_id = $1
`;

const SELECT_CANDIDATES_SQL = `
  select ${CANDIDATE_COLUMNS}
  from ingredient_nutrition_candidates
  where nutrition_id = $1
  order by score desc, matched_name asc
`;

const SELECT_CANDIDATE_SQL = `
  select ${CANDIDATE_COLUMNS}
  from ingredient_nutrition_candidates
  where nutrition_id = $1 and id = $2
`;

/** In-place upgrade of the estimate row to the confirmed candidate. */
const CONFIRM_CANDIDATE_SQL = `
  update ingredient_nutrition
  set display_name = $2, calories_kcal = $3, protein_g = $4, carbs_g = $5,
      fiber_g = $6, fat_g = $7, sodium_mg = $8, sugar_g = $9,
      provenance = $10, source_ref = $11, source_dataset = $12,
      source_brand = $13, match_status = 'confirmed', matched_name = $14,
      last_checked_at = $15, portions = $16, portions_ai_estimate = false,
      updated_at = now()
  where id = $1
  returning id
`;

/**
 * Reject: the estimate stands as the accepted values for this
 * ingredient. match_status 'auto' is the resolver's signal not to
 * re-propose candidates for the row on later self-upgrade re-checks.
 */
const REJECT_CANDIDATES_SQL = `
  update ingredient_nutrition
  set match_status = 'auto', updated_at = now()
  where id = $1
  returning id
`;

const parsePortions = (value: unknown): NutritionPortion[] => {
  const list: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  if (!Array.isArray(list)) {
    return [];
  }
  return list.filter(
    (portion): portion is NutritionPortion =>
      typeof portion === 'object' &&
      portion !== null &&
      typeof (portion as {label?: unknown}).label === 'string' &&
      typeof (portion as {grams?: unknown}).grams === 'number',
  );
};

const mapCandidateDbRow = (
  row: CandidateDbRow,
): StoredNutritionCandidate => ({
  id: row.id,
  provenance: row.provenance,
  sourceRef: row.source_ref,
  sourceDataset: row.source_dataset,
  sourceBrand: row.source_brand,
  matchedName: row.matched_name,
  score: row.score,
  portions: parsePortions(row.portions),
  values: {
    caloriesKcal: row.calories_kcal,
    proteinG: row.protein_g,
    carbsG: row.carbs_g,
    fiberG: row.fiber_g,
    fatG: row.fat_g,
    sodiumMg: row.sodium_mg,
    sugarG: row.sugar_g,
  },
});

const candidateParams = (
  nutritionId: string,
  candidate: NutritionCandidate,
): unknown[] => [
  nutritionId,
  candidate.provenance,
  candidate.sourceRef,
  candidate.sourceDataset,
  candidate.sourceBrand,
  candidate.matchedName,
  candidate.score,
  candidate.values.caloriesKcal,
  candidate.values.proteinG,
  candidate.values.carbsG,
  candidate.values.fiberG,
  candidate.values.fatG,
  candidate.values.sodiumMg,
  candidate.values.sugarG,
  JSON.stringify(candidate.portions ?? []),
];

/**
 * Replace the pending candidate set for one estimate row with the
 * lookup's latest below-threshold candidates. Called by the cache
 * resolver whenever it stores (or re-checks) an unconfirmed estimate,
 * so the DQ queue always shows the freshest proposals.
 */
export const replaceNutritionCandidates = async (
  nutritionId: string,
  candidates: NutritionCandidate[],
  queryFn: QueryFn = defaultQuery,
): Promise<void> => {
  await queryFn(DELETE_CANDIDATES_SQL, [nutritionId]);
  for (const candidate of candidates) {
    await queryFn(INSERT_CANDIDATE_SQL, candidateParams(nutritionId, candidate));
  }
};

export const listNutritionCandidates = async (
  nutritionId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<StoredNutritionCandidate[]> => {
  const result = await queryFn<CandidateDbRow>(SELECT_CANDIDATES_SQL, [
    nutritionId,
  ]);
  return result.rows.map(mapCandidateDbRow);
};

export type ConfirmNutritionMatchResult =
  | {outcome: 'confirmed'; candidate: StoredNutritionCandidate}
  | {outcome: 'not-found'};

/**
 * Confirm one proposed match: the estimate row upgrades in place to
 * the candidate's values and provenance (match_status 'confirmed'),
 * and the whole pending set is cleared — the question is settled.
 */
export const confirmNutritionCandidate = async (
  nutritionId: string,
  candidateId: string,
  queryFn: QueryFn = defaultQuery,
  now: Date = new Date(),
): Promise<ConfirmNutritionMatchResult> => {
  const found = await queryFn<CandidateDbRow>(SELECT_CANDIDATE_SQL, [
    nutritionId,
    candidateId,
  ]);
  const row = found.rows[0];
  if (!row) {
    return {outcome: 'not-found'};
  }
  const candidate = mapCandidateDbRow(row);
  const values: Per100gValues = candidate.values;
  const updated = await queryFn(CONFIRM_CANDIDATE_SQL, [
    nutritionId,
    candidate.matchedName,
    values.caloriesKcal,
    values.proteinG,
    values.carbsG,
    values.fiberG,
    values.fatG,
    values.sodiumMg,
    values.sugarG,
    candidate.provenance,
    candidate.sourceRef,
    candidate.sourceDataset,
    candidate.sourceBrand,
    candidate.matchedName,
    now.toISOString(),
    /* c8 ignore next -- this candidate comes from mapCandidateDbRow, whose portions come from parsePortions and are always an array */
    JSON.stringify(candidate.portions ?? []),
  ]);
  if (updated.rows.length === 0) {
    return {outcome: 'not-found'};
  }
  await queryFn(DELETE_CANDIDATES_SQL, [nutritionId]);
  return {outcome: 'confirmed', candidate};
};

/**
 * Reject every proposed match for an estimate row: the candidates
 * are cleared and the stored AI estimate stands (flagged as an
 * estimate wherever it renders, per the UI-flagging tranche).
 */
export const rejectNutritionCandidates = async (
  nutritionId: string,
  queryFn: QueryFn = defaultQuery,
): Promise<{outcome: 'rejected' | 'not-found'}> => {
  const updated = await queryFn(REJECT_CANDIDATES_SQL, [nutritionId]);
  if (updated.rows.length === 0) {
    return {outcome: 'not-found'};
  }
  await queryFn(DELETE_CANDIDATES_SQL, [nutritionId]);
  return {outcome: 'rejected'};
};
