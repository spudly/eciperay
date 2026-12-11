/**
 * USDA FoodData Central client (#1051, primary nutrition source).
 *
 * Search: `GET /fdc/v1/foods/search` with dataType Foundation,
 * SR Legacy, Branded. Ranking is hard-ordered Foundation -> SR Legacy
 * -> Branded (Stephen's settled preference: lab-derived reference
 * data before label data) BEFORE any text score, then by match score
 * within a dataset.
 *
 * Nutrient mapping is by FDC nutrient number: 1008 Energy, 1003
 * Protein, 1005 Carbohydrate by difference, 1079 Fiber total dietary,
 * 1004 Total lipid (fat), 1093 Sodium, 2000 Total sugars.
 *
 * The API key comes from config (`USDA_FDC_API_KEY`); when it is
 * absent the search returns no candidates without any network call,
 * so the lookup chain falls through to Open Food Facts.
 */

import {scoreNameMatch} from './matching.js';
import type {NutritionConfig} from './nutritionConfig.js';
import type {
  FetchFn,
  NutritionCandidate,
  Per100gValues,
  UsdaDataset,
} from './types.js';

export type FdcFoodNutrient = {
  nutrientNumber?: string;
  nutrientName?: string;
  value?: number;
  unitName?: string;
};

export type FdcFood = {
  fdcId?: number;
  description?: string;
  dataType?: string;
  brandOwner?: string;
  brandName?: string;
  foodNutrients?: FdcFoodNutrient[];
};

export type FdcSearchResponse = {
  foods?: FdcFood[];
};

const DATASET_BY_DATA_TYPE: Record<string, UsdaDataset> = {
  Foundation: 'foundation',
  'SR Legacy': 'sr_legacy',
  Branded: 'branded',
};

/** Lower sorts first: Foundation -> SR Legacy -> Branded. */
export const USDA_DATASET_ORDER: Record<UsdaDataset, number> = {
  foundation: 0,
  sr_legacy: 1,
  branded: 2,
};

const finiteOrNull = (value: number | undefined): number | null =>
  value !== undefined && Number.isFinite(value) ? value : null;

const nutrientByNumber = (
  nutrients: FdcFoodNutrient[],
  nutrientNumber: string,
): FdcFoodNutrient | undefined =>
  nutrients.find(nutrient => nutrient.nutrientNumber === nutrientNumber);

/**
 * Energy needs care: FDC carries kcal and kJ entries. Prefer a kcal
 * entry for nutrient 1008; convert a kJ entry (divide by 4.184)
 * rather than storing kilojoules as calories.
 */
const energyKcal = (nutrients: FdcFoodNutrient[]): number | null => {
  const entries = nutrients.filter(
    nutrient => nutrient.nutrientNumber === '1008',
  );
  const kcal = entries.find(
    entry => entry.unitName?.toUpperCase() === 'KCAL',
  );
  if (kcal) {
    return finiteOrNull(kcal.value);
  }
  const kj = entries.find(entry => entry.unitName?.toUpperCase() === 'KJ');
  return kj?.value !== undefined && Number.isFinite(kj.value)
    ? kj.value / 4.184
    : null;
};

export const mapFdcFoodValues = (food: FdcFood): Per100gValues => {
  const nutrients = food.foodNutrients ?? [];
  const byNumber = (number: string) =>
    finiteOrNull(nutrientByNumber(nutrients, number)?.value);
  return {
    caloriesKcal: energyKcal(nutrients),
    proteinG: byNumber('1003'),
    carbsG: byNumber('1005'),
    fiberG: byNumber('1079'),
    fatG: byNumber('1004'),
    sodiumMg: byNumber('1093'),
    sugarG: byNumber('2000'),
  };
};

const hasAnyValue = (values: Per100gValues): boolean =>
  Object.values(values).some(value => value !== null);

/** Map one raw FDC food to a candidate; null when it cannot be used. */
export const mapFdcFood = (food: FdcFood): NutritionCandidate | null => {
  const dataset =
    food.dataType !== undefined
      ? DATASET_BY_DATA_TYPE[food.dataType]
      : undefined;
  if (
    food.fdcId === undefined ||
    food.description === undefined ||
    dataset === undefined
  ) {
    return null;
  }
  const values = mapFdcFoodValues(food);
  if (!hasAnyValue(values)) {
    return null;
  }
  return {
    provenance: 'usda_fdc',
    sourceRef: String(food.fdcId),
    sourceDataset: dataset,
    sourceBrand: food.brandName ?? food.brandOwner ?? null,
    matchedName: food.description,
    values,
    score: 0,
  };
};

/** Hard dataset order first, then match score within a dataset. */
export const rankUsdaCandidates = (
  query: string,
  candidates: NutritionCandidate[],
): NutritionCandidate[] =>
  candidates
    .map(candidate => ({...candidate, score: scoreNameMatch(query, candidate.matchedName)}))
    .sort((a, b) => {
      const datasetDelta =
        USDA_DATASET_ORDER[a.sourceDataset ?? 'branded'] -
        USDA_DATASET_ORDER[b.sourceDataset ?? 'branded'];
      return datasetDelta !== 0 ? datasetDelta : b.score - a.score;
    });

export type SearchFoodDataCentralDeps = {
  config: NutritionConfig;
  fetchFn?: FetchFn;
};

/**
 * Search FoodData Central for an ingredient. Returns ranked candidates
 * (best first). Returns [] without a network call when no API key is
 * configured. Throws on a non-OK response — the lookup chain catches
 * per-source failures and falls through to the next tier.
 */
export const searchFoodDataCentral = async (
  query: string,
  deps: SearchFoodDataCentralDeps,
): Promise<NutritionCandidate[]> => {
  const {config} = deps;
  if (!config.usdaApiKey) {
    return [];
  }
  const fetchFn = deps.fetchFn ?? globalThis.fetch;
  const params = new URLSearchParams({
    query,
    dataType: 'Foundation,SR Legacy,Branded',
    pageSize: '25',
    api_key: config.usdaApiKey,
  });
  const response = await fetchFn(
    `${config.usdaBaseUrl}/foods/search?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(
      `USDA FoodData Central search failed with status ${response.status}`,
    );
  }
  const body = (await response.json()) as FdcSearchResponse;
  const candidates = (body.foods ?? []).flatMap(food => {
    const candidate = mapFdcFood(food);
    return candidate ? [candidate] : [];
  });
  return rankUsdaCandidates(query, candidates);
};
