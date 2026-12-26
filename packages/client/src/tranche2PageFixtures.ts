import type {AdminSectionNavData} from '@spudly/ui/pages/shared/AdminSectionNav';

import type {AdminPageSection} from './AdminPage.js';
import type {ShoppingListPageLine} from './ShoppingListPage.js';
import type {
  UnifiedLandingPageFeature,
  UnifiedLandingPageProps,
} from './UnifiedLandingPage.js';

/**
 * Story/test fixtures for the tranche-2 migrated pages (#1019, #1020,
 * #1022, #1023), adapted from design-system `main` fixtures: shopping-list
 * lines in the page's shape (quantity labels pre-composed), the admin
 * sections and landing nav a host supplies, and the unified landing's
 * shared rail + feature showcases with each variant's lead data.
 */
export const shoppingListFixture: {lines: ShoppingListPageLine[]} = {
  lines: [
    {
      key: 'chicken-breast',
      name: 'Chicken breast',
      quantityLabel: '2 lb',
      isChecked: true,
    },
    {
      key: 'heavy-cream',
      name: 'Heavy cream',
      quantityLabel: '1 pint',
      isChecked: false,
    },
    {
      key: 'parmesan',
      name: 'Parmesan, grated',
      quantityLabel: '1 cup',
      isOptional: true,
      isChecked: false,
    },
    {key: 'cocoa', name: 'Cocoa powder', quantityLabel: null, isChecked: false},
  ],
};

export const adminPageFixture: {sections: AdminPageSection[]} = {
  sections: [
    {
      label: 'Tags',
      description: 'Manage the tags you apply to recipes.',
      href: '/admin/tags',
    },
    {
      label: 'Data Quality',
      description: 'Review recipes that need an image, provenance, or linking.',
      href: '/admin/data-quality',
    },
  ],
};

export const adminLandingNavFixture: AdminSectionNavData = {
  items: [
    {value: 'admin', label: 'Admin', href: '/admin'},
    {value: 'tags', label: 'Tags', href: '/admin/tags'},
    {value: 'data-quality', label: 'Data Quality', href: '/admin/data-quality'},
  ],
  current: 'admin',
};

const unifiedLandingFeaturesFixture: UnifiedLandingPageFeature[] = [
  {
    title: 'Tweak any recipe',
    description: 'Make a recipe your own and keep the original beside it.',
    detail: 'Every change is tracked, so you can always go back.',
    href: '/signup',
    ctaLabel: 'Start tweaking',
    imageUrl: 'https://example.com/tweak.jpg',
    imageAlt: 'A recipe being tweaked',
    examplesTitle: 'See it in action',
    examples: [
      {label: 'Lighter', prompt: 'Make it lighter', result: 'Done — swapped in yogurt.'},
      {label: 'Spicier', prompt: 'Make it spicier', result: 'Done — added chiltepin.'},
    ],
    comparison: {
      toggleLabel: 'Show tweaked version',
      beforeLabel: 'Original',
      beforeText: 'The recipe as written.',
      afterLabel: 'Tweaked',
      afterText: 'The recipe as you made it.',
    },
  },
  {
    title: 'Plan the week',
    description: 'Drag dinners onto the week and get one shopping list.',
    href: '/signup',
    ctaLabel: 'Plan a week',
    imageSide: 'right',
    examples: [{label: 'Quick', prompt: 'Plan three weeknight dinners'}],
  },
];

export const unifiedLandingSharedFixture: Pick<
  UnifiedLandingPageProps,
  'recipeRailTitle' | 'recipeRail' | 'recipeRailEmptyMessage' | 'featuresTitle' | 'features'
> = {
  recipeRailTitle: 'From the community',
  recipeRailEmptyMessage: 'No public recipes yet — check back soon.',
  recipeRail: [
    {
      id: 'tuscan-chicken',
      slug: 'tuscan-chicken',
      title: 'Tuscan Chicken',
      imageUrl: 'https://example.com/chicken.jpg',
      communityRating: 4.8,
      authorDisplayName: 'Maria',
      href: '/recipe/tuscan-chicken/tuscan-chicken',
    },
  ],
  featuresTitle: 'Everything you need to cook',
  features: unifiedLandingFeaturesFixture,
};

export const unifiedLandingGuestFixture: Pick<
  UnifiedLandingPageProps,
  'variant' | 'heroTitle' | 'heroSubtitle' | 'signInCta' | 'signUpCta'
> = {
  variant: 'guest',
  heroTitle: 'Your recipes, organized and ready to cook',
  heroSubtitle: 'Save recipes from anywhere, make them your own, and plan the week.',
  signInCta: {label: 'Sign in', href: '/signin'},
  signUpCta: {label: 'Sign up free', href: '/signup'},
};

export const unifiedLandingSignedInFixture: Pick<
  UnifiedLandingPageProps,
  | 'variant'
  | 'title'
  | 'subtitle'
  | 'todaysMealPlanTitle'
  | 'todaysMealPlan'
  | 'recentTitle'
  | 'recentEmptyMessage'
  | 'recentRecipes'
> = {
  variant: 'signed-in',
  title: 'Welcome back',
  subtitle: 'Pick up where you left off.',
  todaysMealPlanTitle: "Today's meal plan",
  todaysMealPlan: {
    planTitle: 'Weeknight plan',
    entries: [
      {id: 'entry-1', title: 'Tuscan Chicken', subtitle: 'Dinner', href: '/recipes/tuscan-chicken'},
      {id: 'entry-2', title: 'Fudgy Brownies', href: '/recipes/fudgy-brownies'},
    ],
  },
  recentTitle: 'Recently viewed',
  recentEmptyMessage: 'No recipes yet. Add your first recipe to get started.',
  recentRecipes: [
    {
      id: 'tuscan-chicken',
      href: '/recipes/tuscan-chicken',
      title: 'Tuscan Chicken',
      subtitle: '4 servings · 45 min',
      rating: 4,
    },
  ],
};
