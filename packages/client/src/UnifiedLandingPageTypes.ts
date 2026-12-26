import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import type {ConsentBannerViewProps} from '@spudly/ui/views/shared/ConsentBannerView';
import type {InstallBannerViewProps} from '@spudly/ui/views/shared/InstallBannerView';

import type {HomePageCookLogForm, HomePageRecipe} from './HomePage.js';

/**
 * Prop and data types for UnifiedLandingPage (#1022, DS #1137 migration),
 * copied from the DS page source into @eciperay/client (host-copy
 * tranche 2). Split out of UnifiedLandingPage.tsx so each module stays
 * under the max-lines limit; the page module re-exports every type here,
 * so the public contract is unchanged.
 */
export type UnifiedLandingPageCta = {
  label: string;
  href: string;
};

/**
 * One concrete usage example for a feature showcase (#1002 rework,
 * Stephen 2026-12-04): a slide label, the prompt in the user's own words,
 * and the result they get back. Examples render as slides in the
 * showcase's carousel; the first example is the initially shown slide.
 */
export type UnifiedLandingPageFeatureExample = {
  label: string;
  prompt: string;
  result?: string;
};

/**
 * A before/after comparison for a feature showcase (#1002 rework): the
 * showcase renders it through the DS Switch — `toggleLabel` names the
 * switch, off shows the before label/text, on shows the after label/text.
 */
export type UnifiedLandingPageFeatureComparison = {
  toggleLabel: string;
  beforeLabel: string;
  beforeText: string;
  afterLabel: string;
  afterText: string;
};

/**
 * Which side of a feature showcase its image renders on (Stephen's
 * 2026-12-04 review of #1006): "left" or "right". A feature may choose
 * its own side via `UnifiedLandingPageFeature.imageSide`; when it does
 * not, the features section alternates sides down the page.
 */
export type UnifiedLandingPageFeatureImageSide = 'left' | 'right';

/**
 * One feature showcase: a photo-forward marketing section (Stephen
 * 2026-12-04). `description` is the feature's pitch and `detail` an
 * optional second pitch paragraph. `imageUrl` is the section's real
 * photography; `examples` / `comparison` carry the interactive usage
 * material. The section's CTA is a primary button carrying `href`
 * (#248), never a press callback.
 */
export type UnifiedLandingPageFeature = {
  title: string;
  description: string;
  href: string;
  ctaLabel: string;
  imageUrl?: string | null;
  imageAlt?: string;
  /** The side this showcase's image renders on. */
  imageSide?: UnifiedLandingPageFeatureImageSide;
  detail?: string;
  examplesTitle?: string;
  examples?: UnifiedLandingPageFeatureExample[];
  comparison?: UnifiedLandingPageFeatureComparison;
};

/**
 * One public recipe rail item, data-shaped like the host's
 * PublicRecipeDiscoveryItem. `href` is the recipe's permalink, composed
 * host-side from the id/slug. The host's server ordering (rating-first,
 * recency tiebreak) is preserved as passed.
 */
export type UnifiedLandingPageRecipeRailItem = {
  id: string;
  slug: string;
  title: string;
  imageUrl?: string | null;
  communityRating?: number | null;
  authorDisplayName?: string | null;
  href: string;
};

/**
 * One entry in today's meal plan: the entry's destination crosses as an
 * href (the host composes it from the entry's meal/recipe target).
 */
export type UnifiedLandingPageMealPlanEntry = {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
};

/**
 * Today's meal plan as data: the plan's title plus the day's entries, in
 * the plan's order. Absent/null on the signed-in lead renders no meal-plan
 * section.
 */
export type UnifiedLandingPageMealPlan = {
  planTitle: string;
  entries: UnifiedLandingPageMealPlanEntry[];
};

/** The consent banner as data (#879): the ConsentBannerView prop shape. */
export type UnifiedLandingPageConsentBanner = ConsentBannerViewProps;
/** The install banner as data (#879): the InstallBannerView prop shape. */
export type UnifiedLandingPageInstallBanner = InstallBannerViewProps;

export type UnifiedLandingPageProps = {
  /** The page footer data (#410): one footer object supplied by the host. */
  footer?: BigFooterData;
  /** The consent banner as data (#879); absent or null renders no banner. */
  consentBanner?: UnifiedLandingPageConsentBanner | null;
  /** The install banner as data (#879); absent or null renders no banner. */
  installBanner?: UnifiedLandingPageInstallBanner | null;
  /** Which lead the page renders: "guest" or "signed-in". */
  variant: 'guest' | 'signed-in';
  /** Guest lead only: the hero's headline text. */
  heroTitle?: string;
  /** Guest lead only: the supporting line under the hero headline. */
  heroSubtitle?: string;
  /** Guest lead only: the sign-in call to action. */
  signInCta?: UnifiedLandingPageCta;
  /** Guest lead only: the sign-up call to action. */
  signUpCta?: UnifiedLandingPageCta;
  /** Signed-in lead only: the personalized lead's heading. */
  title?: string;
  /** Signed-in lead only: the supporting line under the lead heading. */
  subtitle?: string;
  /** Section heading above today's meal plan entries. */
  todaysMealPlanTitle?: string;
  /** Signed-in lead only: today's meal plan as data. */
  todaysMealPlan?: UnifiedLandingPageMealPlan | null;
  /** Section heading above the recent recipes. */
  recentTitle?: string;
  /** Signed-in lead only: the user's recent recipes, in array order. */
  recentRecipes?: HomePageRecipe[];
  /** Signed-in lead only: message shown when there are no recent recipes. */
  recentEmptyMessage?: string;
  /** Log-cook callback with the HomePage semantics. */
  onLogCookPress?: (recipeId: string) => void;
  /**
   * The expanded recent row's cook-log form (#930 contract, reused from
   * HomePage): while a form is open for a row, the page renders the DS
   * RatingForm as that row's accessory.
   */
  cookLogForm?: HomePageCookLogForm | null;
  /** Signed-in lead only: whether the recent recipes are still loading. */
  loadingRecent?: boolean;
  /** Heading above the public recipe rail, shown in both variants. */
  recipeRailTitle: string;
  /** The public recipes in the rail, in the host's order. */
  recipeRail: UnifiedLandingPageRecipeRailItem[];
  /** Message shown in the rail when it has no recipes. */
  recipeRailEmptyMessage?: string;
  /** Whether the rail's recipes are still loading. */
  loadingRecipeRail?: boolean;
  /** Heading above the feature showcases, shown in both variants. */
  featuresTitle: string;
  /** The features to pitch, one showcase section per feature. */
  features: UnifiedLandingPageFeature[];
};
