// The unified landing page's shared copy (#832): the section titles
// and the five feature showcases the web host passes to the design
// system's UnifiedLandingPage as ONE `features` array, in render
// order — Tweak, recipe import, meal planning, cook mode (the meal
// timeline, #964), and the MCP server. Stephen approved this content
// shape on 2026-12-03: guests and signed-in users share these
// sections; only the lead differs by auth state.
//
// The copy follows the voice rule (#1000): Eciperay speaks in first
// person and is the actor — no copy credits AI with the work, and
// the feature is just "Tweak". Like landingCopy, these are the
// canonical English strings; the page-lead copy that predates this
// module (hero, signed-in title, recent recipes) still flows
// through the hosts' Lingui catalogs.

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
