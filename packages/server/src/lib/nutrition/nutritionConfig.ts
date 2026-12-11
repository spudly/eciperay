/**
 * Configuration for the #1051 nutrition source clients, following the
 * `paddleConfig.ts` pattern: a small typed module reading `process.env`.
 *
 * The USDA FoodData Central key comes from `USDA_FDC_API_KEY` (a free
 * api.data.gov key, held as a Fly secret — never in code). Deliberately
 * unlike Paddle production mode, a missing key does NOT fail anything:
 * nutrition must never take the server down, so the USDA tier is
 * skipped (with a warning from the lookup) and the chain falls through
 * to Open Food Facts.
 */

export type NutritionConfig = {
  usdaApiKey: string | undefined;
  usdaBaseUrl: string;
  offBaseUrl: string;
  /** OFF asks API consumers to identify themselves via User-Agent. */
  offUserAgent: string;
};

const DEFAULT_USDA_BASE_URL = 'https://api.nal.usda.gov/fdc/v1';
const DEFAULT_OFF_BASE_URL = 'https://world.openfoodfacts.org';
const DEFAULT_OFF_USER_AGENT = 'Eciperay/1.0 (ingredient nutrition lookup)';

type Env = Record<string, string | undefined>;

const nonEmpty = (value: string | undefined): string | undefined =>
  value !== undefined && value.trim().length > 0 ? value : undefined;

const stripTrailingSlash = (url: string): string => url.replace(/\/+$/, '');

export const getNutritionConfig = (
  env: Env = process.env,
): NutritionConfig => ({
  usdaApiKey: nonEmpty(env['USDA_FDC_API_KEY']),
  usdaBaseUrl: stripTrailingSlash(
    nonEmpty(env['USDA_FDC_BASE_URL']) ?? DEFAULT_USDA_BASE_URL,
  ),
  offBaseUrl: stripTrailingSlash(
    nonEmpty(env['OPEN_FOOD_FACTS_BASE_URL']) ?? DEFAULT_OFF_BASE_URL,
  ),
  offUserAgent:
    nonEmpty(env['OPEN_FOOD_FACTS_USER_AGENT']) ?? DEFAULT_OFF_USER_AGENT,
});
