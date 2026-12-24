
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
export {eciperayFooterFixture} from './eciperayFooterFixture.js';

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
