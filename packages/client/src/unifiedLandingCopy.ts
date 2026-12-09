// The unified landing page's shared copy (#832): section titles and
// five feature showcases passed to UnifiedLandingPage as one `features`
// array in render order - Tweak, recipe import, meal planning, cook
// mode (#964), and the MCP server. Guests and signed-in users share
// these sections; only the lead differs (#832, 2026-12-03). Copy follows
// the voice rule (#1000): first person, no crediting AI; canonical
// English strings (lead copy still flows through Lingui catalogs).

export type UnifiedLandingFeatureExample = {
  label: string;
  prompt: string;
  result: string;
};

export type UnifiedLandingFeatureComparison = {
  toggleLabel: string;
  beforeLabel: string;
  beforeText: string;
  afterLabel: string;
  afterText: string;
};

export type UnifiedLandingFeature = {
  title: string;
  description: string;
  detail: string;
  imageUrl: string;
  imageAlt: string;
  href: string;
  ctaLabel: string;
  examplesTitle: string;
  examples: UnifiedLandingFeatureExample[];
  comparison?: UnifiedLandingFeatureComparison;
};

export const UNIFIED_LANDING_SIGN_IN_CTA = 'Sign in';
export const UNIFIED_LANDING_RAIL_TITLE = 'From the community';
export const UNIFIED_LANDING_RAIL_EMPTY_MESSAGE =
  'No public recipes yet — check back soon.';
export const UNIFIED_LANDING_FEATURES_TITLE = 'Everything you need to cook';
export const UNIFIED_LANDING_TODAYS_MEAL_PLAN_TITLE = "Today's meal plan";

export {UNIFIED_LANDING_FEATURES} from './unifiedLandingFeatures.js';
