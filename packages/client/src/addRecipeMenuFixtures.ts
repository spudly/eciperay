import type {BigFooterData} from '@spudly/ui/pages';

/**
 * Story fixtures for the migrated AddRecipeMenuPage (#992), copied
 * from spudly/design-system `main` (src/pages/shared/fixtures/):
 * the add-recipe menu options are app data — labels, descriptions,
 * and navigation targets — and the footer fixture carries the
 * Legal column convention (Privacy, Terms, and "Do Not Sell or
 * Share My Personal Information", #408) as caller data. Hrefs are
 * root-relative story destinations.
 */
export const addRecipeMenuFixture = {
  options: [
    {
      label: 'Create manually',
      description: 'Type in a recipe from scratch.',
      href: '/recipes/new/manual',
    },
    {
      label: 'Generate',
      description: "Describe what you want and I'll draft it.",
      href: '/recipes/new/ai',
    },
    {
      label: 'Import from text',
      description: 'Paste a recipe from anywhere.',
      href: '/recipes/new/import-text',
    },
    {
      label: 'Import from URL',
      description: 'Pull a recipe from a web page.',
      href: '/recipes/new/import-url',
    },
    {
      label: 'Import from image',
      description: 'Snap a photo of a recipe card or page.',
      href: '/recipes/new/import-image',
    },
  ],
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
