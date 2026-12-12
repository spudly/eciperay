import type {Meta, StoryObj} from '@storybook/react-vite';

import {
  adminDataQualityNavFixture,
  adminDataQualityNutritionMatchesFixture,
  adminDataQualityRowsFixture,
  eciperayFooterFixture,
} from './adminDataQualityFixtures.js';
import {
  AdminDataQualityPage,
  type AdminDataQualityRow,
} from './AdminDataQualityPage.js';

/**
 * Stories for the migrated AdminDataQualityPage (#993, DS #1137), copied from
 * spudly/design-system `main`
 * (src/pages/eciperay/AdminDataQualityPage.stories.tsx) beside the page copy;
 * they run in the web host's Storybook (#991), which globs @eciperay/client
 * stories since #1033. The DS `InFlight` and `Succeeded` stories are NOT
 * copied: they seed the page through `initialPendingOperation` /
 * `initialToastOperation` props that the published @spudly/ui (17.0.0)
 * AdminDataQualityPageProps did not carry. The inlined host copy (#1119)
 * carries those props now, so the two stories can return in a follow-up.
 */
const meta: Meta<typeof AdminDataQualityPage> = {
  title: 'Pages/AdminDataQualityPage',
  component: AdminDataQualityPage,
};

export default meta;
type Story = StoryObj<typeof AdminDataQualityPage>;

const noopHandlers = {
  onGenerateImage: () => {
    /* noop */
  },
  onRunLinking: () => {
    /* noop */
  },
  onSetProvenance: () => {
    /* noop */
  },
  onReword: () => {
    /* noop */
  },
  onMakePublic: () => {
    /* noop */
  },
};

const failingHandlers = {
  onGenerateImage: () => false,
  onRunLinking: () => false,
  onSetProvenance: () => false,
  onReword: () => false,
  onMakePublic: () => false,
};

const longProvenanceRows: AdminDataQualityRow[] = [
  {
    recipeId: 'recipe-long-url',
    versionId: 'version-long-url',
    title: 'Black Pepper Beef',
    ownerEmail: 'cook@example.com',
    visibility: 'private',
    imageUrl: 'https://example.com/beef.jpg',
    provenance: {
      source: 'import_url',
      detail:
        'https://www.nytimes.com/2026/01/15/dining/black-pepper-beef-recipe.html?unlocked_article_code=1.abc.DEFGHIJKLmnop&qrstuv=wxyz1234567890&smid=url-share&tracking_parameter=very-long-unbroken-string-that-must-not-overflow-the-card',
    },
    warnings: [],
    issues: ['no-image'],
  },
  {
    recipeId: 'recipe-short-url',
    versionId: 'version-short-url',
    title: 'Garden Salad',
    ownerEmail: 'cook@example.com',
    visibility: 'private',
    imageUrl: 'https://example.com/salad.jpg',
    provenance: {source: 'import_url', detail: 'https://example.com/salad'},
    warnings: [],
    issues: ['no-image'],
  },
];

/**
 * The queue grouped by issue kind: the first row has no image and no provenance
 * (Generate image offered, Make public disabled with the "Set provenance first"
 * note, Reword offered because the recipe is private), the second offers Run
 * linking and an editorial deep link, and the third is unlisted with provenance
 * set, so Make public is enabled and Reword is not offered.
 */
export const WithRows: Story = {
  render: () => (
    <AdminDataQualityPage
      footer={eciperayFooterFixture}
      adminNav={adminDataQualityNavFixture}
      rows={adminDataQualityRowsFixture}
      {...noopHandlers}
    />
  ),
};

/** The provenance editor open on the first row, seeded for static captures. */
export const EditingProvenance: Story = {
  render: () => (
    <AdminDataQualityPage
      footer={eciperayFooterFixture}
      adminNav={adminDataQualityNavFixture}
      rows={adminDataQualityRowsFixture}
      initialEditingProvenanceRecipeId="recipe-1"
      {...noopHandlers}
    />
  ),
};

/**
 * Every handler reports failure; the generate-image failure is seeded so the
 * failure toast renders from the first frame.
 */
export const FailingActions: Story = {
  render: () => (
    <AdminDataQualityPage
      footer={eciperayFooterFixture}
      adminNav={adminDataQualityNavFixture}
      rows={adminDataQualityRowsFixture}
      initialFailedOperation="generateImage"
      {...failingHandlers}
    />
  ),
};

/**
 * A row whose provenance is a long imported URL beside a short-provenance row:
 * both headers keep the same layout, with the long provenance line truncated to
 * one line.
 */
export const LongProvenanceUrl: Story = {
  render: () => (
    <AdminDataQualityPage
      footer={eciperayFooterFixture}
      adminNav={adminDataQualityNavFixture}
      rows={longProvenanceRows}
      {...noopHandlers}
    />
  ),
};

/**
 * The nutrition matching section (#1051): an ingredient on AI-estimated
 * values with a USDA and an Open Food Facts candidate to confirm (the
 * OFF candidate shows its ODbL attribution), plus the keep-estimate
 * action.
 */
export const NutritionMatches: Story = {
  render: () => (
    <AdminDataQualityPage
      footer={eciperayFooterFixture}
      adminNav={adminDataQualityNavFixture}
      rows={adminDataQualityRowsFixture}
      nutritionMatches={adminDataQualityNutritionMatchesFixture}
      onConfirmNutritionMatch={() => {
        /* noop */
      }}
      onRejectNutritionMatch={() => {
        /* noop */
      }}
      {...noopHandlers}
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <AdminDataQualityPage
      footer={eciperayFooterFixture}
      adminNav={adminDataQualityNavFixture}
      rows={[]}
      loading
      {...noopHandlers}
    />
  ),
};

export const Empty: Story = {
  render: () => (
    <AdminDataQualityPage
      footer={eciperayFooterFixture}
      adminNav={adminDataQualityNavFixture}
      rows={[]}
      {...noopHandlers}
    />
  ),
};
