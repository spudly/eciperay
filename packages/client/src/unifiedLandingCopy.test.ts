import {
  UNIFIED_LANDING_FEATURES,
  UNIFIED_LANDING_FEATURES_TITLE,
  UNIFIED_LANDING_RAIL_EMPTY_MESSAGE,
  UNIFIED_LANDING_RAIL_TITLE,
  UNIFIED_LANDING_SIGN_IN_CTA,
  UNIFIED_LANDING_TODAYS_MEAL_PLAN_TITLE,
} from './unifiedLandingCopy.js';

describe('unifiedLandingCopy', () => {
  test('exports the shared section titles', () => {
    expect(UNIFIED_LANDING_SIGN_IN_CTA).toBeTruthy();
    expect(UNIFIED_LANDING_RAIL_TITLE).toBeTruthy();
    expect(UNIFIED_LANDING_RAIL_EMPTY_MESSAGE).toBeTruthy();
    expect(UNIFIED_LANDING_FEATURES_TITLE).toBeTruthy();
    expect(UNIFIED_LANDING_TODAYS_MEAL_PLAN_TITLE).toBeTruthy();
  });

  test('carries the five approved showcases in render order (#832)', () => {
    expect(UNIFIED_LANDING_FEATURES.map(feature => feature.title)).toEqual([
      'Tweak',
      'Import from anywhere',
      'Meal planning',
      'Every dish, done at the same time',
      'Connect your assistant',
    ]);
  });

  test('every showcase is a full marketing section with a real entry point', () => {
    for (const feature of UNIFIED_LANDING_FEATURES) {
      expect(feature.description.length).toBeGreaterThan(80);
      expect(feature.detail.length).toBeGreaterThan(80);
      expect(feature.imageUrl).toMatch(/^https:\/\//);
      expect(feature.imageAlt).toBeTruthy();
      expect(feature.href).toMatch(/^\//);
      expect(feature.ctaLabel).toBeTruthy();
      expect(feature.examples.length).toBeGreaterThanOrEqual(2);
      for (const example of feature.examples) {
        expect(example.prompt).toBeTruthy();
        expect(example.result).toBeTruthy();
      }
      // Voice rule (#1000): Eciperay is the actor, never "AI".
      expect(feature.description).not.toMatch(/\bAI\b/);
    }
  });

  test('the cook mode showcase leads with the meal timeline (#964)', () => {
    const cookMode = UNIFIED_LANDING_FEATURES[3];
    expect(cookMode?.description).toContain('single timeline');
    expect(cookMode?.description).toContain('all finish together');
    expect(cookMode?.comparison).toBeUndefined();
    expect(UNIFIED_LANDING_FEATURES[0]?.comparison).toBeDefined();
  });
});
