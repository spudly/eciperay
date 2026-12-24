import type {BigFooterData} from '@spudly/ui/pages';

import type {
  ImportReviewPageProps,
  ImportReviewProvenanceOption,
} from './ImportReviewPage.js';

/**
 * Story/test fixtures for the migrated ImportReviewPage (#1003),
 * copied from spudly/design-system `main`
 * (src/pages/eciperay/ImportReviewPage.stories.tsx and
 * src/pages/shared/fixtures/eciperayFooterFixture.ts): the
 * footer fixture carries the Legal column convention (Privacy,
 * Terms, and "Do Not Sell or Share My Personal Information",
 * #408) as caller data. Hrefs are root-relative story
 * destinations.
 */
export const eciperayFooterFixture: BigFooterData = {
  brand: {label: 'Eciperay', href: '/', mark: 'eciperay'},
  columns: [
    {
      title: 'Product',
      links: [
        {label: 'Recipes', href: '/recipes'},
        {label: 'Meal plans', href: '/meal-plans'},
        {label: 'Discover', href: '/discover'},
      ],
    },
    {
      title: 'Company',
      links: [
        {label: 'About', href: '/about'},
        {label: 'Feedback', href: '/feedback'},
      ],
    },
    {
      title: 'Legal',
      links: [
        {label: 'Privacy Policy', href: '/privacy'},
        {label: 'Terms of Service', href: '/terms'},
        {
          label: 'Do Not Sell or Share My Personal Information',
          href: '/do-not-sell-or-share',
        },
      ],
    },
  ],
  storeLinks: [
    {label: 'Download on the App Store', href: '/app-store', store: 'app-store'},
    {label: 'Get it on Google Play', href: '/google-play', store: 'google-play'},
  ],
  socialLinks: [
    {label: 'Eciperay on Facebook', href: '/social/facebook', icon: 'facebook'},
    {label: 'Eciperay on Instagram', href: '/social/instagram', icon: 'instagram'},
    {label: 'Eciperay on Twitter', href: '/social/twitter', icon: 'twitter'},
  ],
};

/**
 * The preview fixture, copied from the DS stories: the preview
 * is data (#684) — hosts pass their parsed recipe's preview
 * content and the page renders RecipePreviewView in the card.
 * The fixture is the parsed stroganoff.
 */
export const importReviewPreviewFixture: ImportReviewPageProps['preview'] = {
  title: 'Creamy Mushroom Stroganoff',
  metaLabel: 'Serves 4 · 35 minutes',
  ingredients: ['12 oz egg noodles', '1 lb mushrooms', '1 cup sour cream'],
};

/**
 * The provenance fixture (#957), copied from the DS stories:
 * the host owns the type list — plain types that need no value,
 * and the cookbook type, whose value is the cookbook's name
 * typed by hand.
 */
export const importReviewProvenanceOptionsFixture: ImportReviewProvenanceOption[] =
  [
    {id: 'original', label: 'Original recipe'},
    {id: 'family', label: 'Family recipe'},
    {
      id: 'cookbook',
      label: 'Cookbook',
      requiresValue: true,
      valueLabel: 'Cookbook name',
    },
  ];
