import type {AdminSectionNavData, BigFooterData} from '@spudly/ui';

import type {AdminDataQualityRow} from './AdminDataQualityPage.js';
import type {AdminDataQualityNutritionMatch} from './AdminDataQualityNutritionMatches.js';

/**
 * Story fixtures for the migrated AdminDataQualityPage (#993),
 * copied from spudly/design-system `main`
 * (src/pages/eciperay/AdminDataQualityPage.stories.tsx and
 * src/pages/shared/fixtures/): the queue rows are app data —
 * titles, owners, provenance, warnings, and issue kinds — the
 * admin nav carries the host's section destinations, and the
 * footer fixture carries the Legal column convention (Privacy,
 * Terms, and "Do Not Sell or Share My Personal Information",
 * #408) as caller data. Hrefs are root-relative story
 * destinations.
 */
export const adminDataQualityRowsFixture: AdminDataQualityRow[] = [
  {
    recipeId: 'recipe-1',
    versionId: 'version-1',
    title: 'Weeknight Tomato Pasta',
    ownerEmail: 'cook@example.com',
    visibility: 'private',
    imageUrl: null,
    provenance: null,
    warnings: [
      {
        kind: 'unmentioned-ingredient',
        ingredientName: 'basil',
        editorHref: '/recipes/recipe-1/edit',
      },
    ],
    issues: ['no-image', 'no-provenance', 'unmentioned-ingredient'],
  },
  {
    recipeId: 'recipe-2',
    versionId: 'version-2',
    title: "Grandma's Cookbook Cake",
    ownerEmail: 'baker@example.com',
    visibility: 'private',
    imageUrl: 'https://example.com/cake.jpg',
    provenance: {
      source: 'import_cookbook_photo',
      detail: 'Family Cookbook, p. 42',
    },
    warnings: [
      {
        kind: 'missing-ingredient',
        ingredientName: 'vanilla',
        stepNumber: 3,
        editorHref: '/recipes/recipe-2/edit',
      },
    ],
    issues: ['never-linked', 'missing-ingredient'],
  },
  {
    recipeId: 'recipe-3',
    versionId: 'version-3',
    title: 'Imported Noodle Soup',
    ownerEmail: 'noodle@example.com',
    visibility: 'unlisted',
    imageUrl: 'https://example.com/soup.jpg',
    provenance: {source: 'import_url', detail: 'https://example.com/soup'},
    warnings: [{kind: 'collective-mention', term: 'the vegetables', stepNumber: 2}],
    issues: ['collective-mention'],
  },
];

/**
 * Nutrition matches awaiting confirmation (#1051): one ingredient on
 * an AI estimate with a USDA candidate and an OFF candidate (the OFF
 * row renders its ODbL attribution in the section).
 */
export const adminDataQualityNutritionMatchesFixture: AdminDataQualityNutritionMatch[] =
  [
    {
      nutritionId: 'nutrition-1',
      ingredientName: 'hazelnut spread',
      usageCount: 3,
      candidates: [
        {
          candidateId: 'candidate-1',
          provenance: 'usda_fdc',
          sourceRef: '172000',
          sourceDataset: 'sr_legacy',
          sourceBrand: null,
          matchedName: 'Hazelnut spread, ready-to-eat',
          score: 0.55,
          caloriesKcal: 541,
          proteinG: 6,
          carbsG: 58,
          fiberG: 3,
          fatG: 31,
          sodiumMg: 40,
        },
        {
          candidateId: 'candidate-2',
          provenance: 'open_food_facts',
          sourceRef: '3017620422003',
          sourceDataset: null,
          sourceBrand: 'Nutella',
          matchedName: 'Hazelnut spread',
          score: 0.5,
          caloriesKcal: 539,
          proteinG: 6.3,
          carbsG: 57.5,
          fiberG: 3.4,
          fatG: 30.9,
          sodiumMg: 42,
        },
      ],
    },
  ];

export const adminDataQualityNavFixture: AdminSectionNavData = {
  items: [
    {value: 'admin', label: 'Admin', href: '/admin'},
    {value: 'tags', label: 'Tags', href: '/tags'},
    {value: 'data-quality', label: 'Data Quality', href: '/admin/data-quality'},
  ],
  current: 'data-quality',
};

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
