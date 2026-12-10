import type {Meta, StoryObj} from '@storybook/react-vite';

import {
  eciperayFooterFixture,
  importReviewPreviewFixture,
  importReviewProvenanceOptionsFixture,
} from './importReviewFixtures.js';
import {ImportReviewPage} from './ImportReviewPage.js';

/**
 * Stories for the migrated ImportReviewPage (#1003, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/ImportReviewPage.stories.tsx) beside the
 * page copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there (#1033).
 * The DS stories' five states carry over unchanged — Ready,
 * WithProvenance, WithProvenanceTypeNoValue,
 * WithProvenanceCookbookValue, and WithImage — because the page
 * is fully controlled: the preview and provenance are
 * story-supplied data and the accept/edit actions are bare
 * intents, exactly as a host supplies them.
 *
 * Adaptation: the DS WithImage story passes the DS's inline
 * `storyImageWide` fixture (a DS-internal asset import); the
 * host story passes a plain example image URL instead, the
 * convention the other migrated client stories use.
 */
const meta: Meta<typeof ImportReviewPage> = {
  title: 'Pages/ImportReviewPage',
  component: ImportReviewPage,
};

export default meta;
type Story = StoryObj<typeof ImportReviewPage>;

const noop = () => {
  /* noop */
};

/** Shared story props: footer, version, preview, and idle handlers. */
const reviewBase = {
  footer: eciperayFooterFixture,
  versionLabel: 'v1',
  preview: importReviewPreviewFixture,
  busy: false,
  acceptPending: false,
  editsPending: false,
  onAccept: noop,
  onStartEdits: noop,
};

export const Ready: Story = {
  render: () => (
    <>
      <ImportReviewPage {...reviewBase} />
    </>
  ),
};

/**
 * Provenance with no type selected yet (#957): the type
 * selection renders inside the review form, and no value
 * field shows until a type that requires one is picked.
 */
export const WithProvenance: Story = {
  render: () => (
    <>
      <ImportReviewPage
        {...reviewBase}
        provenanceOptions={importReviewProvenanceOptionsFixture}
        provenanceValue=""
        onProvenanceTypeChange={noop}
        onProvenanceValueChange={noop}
      />
    </>
  ),
};

/**
 * A selected type that requires no value (#957): the
 * free-text value field stays hidden.
 */
export const WithProvenanceTypeNoValue: Story = {
  render: () => (
    <>
      <ImportReviewPage
        {...reviewBase}
        provenanceOptions={importReviewProvenanceOptionsFixture}
        provenanceTypeId="family"
        provenanceValue=""
        onProvenanceTypeChange={noop}
        onProvenanceValueChange={noop}
      />
    </>
  ),
};

/**
 * The cookbook type selected (#957): its `requiresValue`
 * reveals the free-text value field, labeled by the option's
 * `valueLabel` ("Cookbook name").
 */
export const WithProvenanceCookbookValue: Story = {
  render: () => (
    <>
      <ImportReviewPage
        {...reviewBase}
        provenanceOptions={importReviewProvenanceOptionsFixture}
        provenanceTypeId="cookbook"
        provenanceValue="The Joy of Cooking"
        onProvenanceTypeChange={noop}
        onProvenanceValueChange={noop}
      />
    </>
  ),
};

/**
 * The image-bearing render: hosts that parsed a photo of the
 * dish pass its URL (and the recipe title as the image's
 * accessible name), and the banner renders above the preview
 * frame. The Ready render passes no image and shows none.
 */
export const WithImage: Story = {
  render: () => (
    <>
      <ImportReviewPage
        {...reviewBase}
        imageUrl="https://example.com/stroganoff.jpg"
        imageAlt="Creamy Mushroom Stroganoff"
      />
    </>
  ),
};
