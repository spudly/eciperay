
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

export {eciperayFooterFixture} from './eciperayFooterFixture.js';
