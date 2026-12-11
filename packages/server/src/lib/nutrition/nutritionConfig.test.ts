import {getNutritionConfig} from './nutritionConfig.js';

describe('getNutritionConfig', () => {
  test('defaults to the live USDA and OFF bases with no key', () => {
    expect(getNutritionConfig({})).toEqual({
      usdaApiKey: undefined,
      usdaBaseUrl: 'https://api.nal.usda.gov/fdc/v1',
      offBaseUrl: 'https://world.openfoodfacts.org',
      offUserAgent: 'Eciperay/1.0 (ingredient nutrition lookup)',
    });
  });

  test('reads the USDA key and base overrides, stripping trailing slashes', () => {
    const config = getNutritionConfig({
      USDA_FDC_API_KEY: 'key-123',
      USDA_FDC_BASE_URL: 'https://example.test/fdc/',
      OPEN_FOOD_FACTS_BASE_URL: 'https://off.example.test/',
      OPEN_FOOD_FACTS_USER_AGENT: 'TestAgent/2.0',
    });
    expect(config.usdaApiKey).toBe('key-123');
    expect(config.usdaBaseUrl).toBe('https://example.test/fdc');
    expect(config.offBaseUrl).toBe('https://off.example.test');
    expect(config.offUserAgent).toBe('TestAgent/2.0');
  });

  test('treats a blank key as unset so the USDA tier is skipped', () => {
    expect(getNutritionConfig({USDA_FDC_API_KEY: '   '}).usdaApiKey).toBeUndefined();
  });
});
