/**
 * Open Food Facts client (#1051, fallback nutrition source — queried
 * only on a USDA no-match). Crowdsourced data: values are
 * lower-confidence and fiber is sometimes missing (null fiber omits
 * net carbs, per #613). No API key; OFF etiquette asks consumers to
 * send an identifying User-Agent.
 *
 * ODbL: OFF-sourced values must carry attribution wherever they are
 * shown — `OPEN_FOOD_FACTS_ATTRIBUTION` is the exact string the UI
 * layer reuses verbatim.
 *
 * Nutriments mapping (per 100g): `energy-kcal_100g`, `proteins_100g`,
 * `carbohydrates_100g`, `fiber_100g` (absent -> null), `fat_100g`,
 * `sodium_100g` (grams -> mg, x1000; when only `salt_100g` is present,
 * sodium = salt / 2.5), `sugars_100g`.
 */

import {scoreNameMatch} from './matching.js';
import type {NutritionConfig} from './nutritionConfig.js';
import type {
  FetchFn,
  NutritionCandidate,
  NutritionPortion,
  Per100gValues,
} from './types.js';

export const OPEN_FOOD_FACTS_ATTRIBUTION =
  'Data from Open Food Facts contributors (ODbL)';

type OffNutriments = Record<string, number | undefined>;

export type OffProduct = {
  code?: string;
  product_name?: string;
  brands?: string;
  nutriments?: OffNutriments;
  /** Free-text serving ("1 slice (28 g)", "28 g"); #1279 portions. */
  serving_size?: string;
  /** Serving weight in grams when OFF provides it numerically. */
  serving_quantity?: number | string;
};

type OffSearchResponse = {
  products?: OffProduct[];
};

const finiteOrNull = (value: number | undefined): number | null =>
  value !== undefined && Number.isFinite(value) ? value : null;

/** OFF `energy_100g` is kilojoules; convert when no kcal field exists. */
const energyKcal = (nutriments: OffNutriments): number | null => {
  const kcal = finiteOrNull(nutriments['energy-kcal_100g']);
  if (kcal !== null) {
    return kcal;
  }
  const kj = finiteOrNull(nutriments['energy_100g']);
  return kj !== null ? kj / 4.184 : null;
};

/** Sodium is stored in mg; OFF reports grams (or salt grams). */
const sodiumMg = (nutriments: OffNutriments): number | null => {
  const sodiumG = finiteOrNull(nutriments['sodium_100g']);
  if (sodiumG !== null) {
    return sodiumG * 1000;
  }
  const saltG = finiteOrNull(nutriments['salt_100g']);
  return saltG !== null ? (saltG / 2.5) * 1000 : null;
};

const mapOffProductValues = (
  nutriments: OffNutriments,
): Per100gValues => ({
  caloriesKcal: energyKcal(nutriments),
  proteinG: finiteOrNull(nutriments['proteins_100g']),
  carbsG: finiteOrNull(nutriments['carbohydrates_100g']),
  fiberG: finiteOrNull(nutriments['fiber_100g']),
  fatG: finiteOrNull(nutriments['fat_100g']),
  sodiumMg: sodiumMg(nutriments),
  sugarG: finiteOrNull(nutriments['sugars_100g']),
});

/**
 * The product's own serving as a count portion (#1279): the numeric
 * serving_quantity is the gram weight; serving_size names it
 * ("1 slice (28 g)"). With no numeric quantity, a bare gram weight
 * in serving_size ("28 g") still yields a "serving" portion.
 */
const mapOffPortions = (product: OffProduct): NutritionPortion[] => {
  const quantity =
    typeof product.serving_quantity === 'string'
      ? Number(product.serving_quantity)
      : product.serving_quantity;
  if (quantity !== undefined && Number.isFinite(quantity) && quantity > 0) {
    return [{label: product.serving_size ?? 'serving', grams: quantity}];
  }
  const bare = product.serving_size?.match(/^\s*(\d+(?:\.\d+)?)\s*g\s*$/i);
  if (bare?.[1]) {
    const grams = Number(bare[1]);
    if (Number.isFinite(grams) && grams > 0) {
      return [{label: 'serving', grams}];
    }
  }
  return [];
};

const hasAnyValue = (values: Per100gValues): boolean =>
  Object.values(values).some(value => value !== null);

/** Map one raw OFF product to a candidate; null when it cannot be used. */
export const mapOffProduct = (product: OffProduct): NutritionCandidate | null => {
  if (
    product.code === undefined ||
    product.product_name === undefined ||
    product.nutriments === undefined
  ) {
    return null;
  }
  const values = mapOffProductValues(product.nutriments);
  if (!hasAnyValue(values)) {
    return null;
  }
  return {
    provenance: 'open_food_facts',
    sourceRef: product.code,
    sourceDataset: null,
    sourceBrand: product.brands ?? null,
    matchedName: product.product_name,
    values,
    portions: mapOffPortions(product),
    score: 0,
  };
};

/** OFF candidates rank purely by match score (no dataset tiers). */
const rankOffCandidates = (
  query: string,
  candidates: NutritionCandidate[],
): NutritionCandidate[] =>
  candidates
    .map(candidate => ({...candidate, score: scoreNameMatch(query, candidate.matchedName)}))
    .sort((a, b) => b.score - a.score);

export type SearchOpenFoodFactsDeps = {
  config: NutritionConfig;
  fetchFn?: FetchFn;
};

/**
 * Search Open Food Facts for an ingredient. Returns ranked candidates
 * (best first). Throws on a non-OK response — the lookup chain
 * catches per-source failures.
 */
export const searchOpenFoodFacts = async (
  query: string,
  deps: SearchOpenFoodFactsDeps,
): Promise<NutritionCandidate[]> => {
  const {config} = deps;
  const fetchFn = deps.fetchFn ?? globalThis.fetch;
  const params = new URLSearchParams({
    search_terms: query,
    fields: 'code,product_name,nutriments,brands,serving_size,serving_quantity',
    page_size: '25',
    json: '1',
  });
  const response = await fetchFn(
    `${config.offBaseUrl}/api/v2/search?${params.toString()}`,
    {headers: {'User-Agent': config.offUserAgent, Accept: 'application/json'}},
  );
  if (!response.ok) {
    throw new Error(
      `Open Food Facts search failed with status ${response.status}`,
    );
  }
  const body = (await response.json()) as OffSearchResponse;
  const candidates = (body.products ?? []).flatMap(product => {
    const candidate = mapOffProduct(product);
    return candidate ? [candidate] : [];
  });
  return rankOffCandidates(query, candidates);
};
