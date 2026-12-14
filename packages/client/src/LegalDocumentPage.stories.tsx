import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {
  legalPrivacyFixture,
  legalTermsFixture,
} from './legalDocumentFixtures.js';
import {LegalDocumentPage} from './LegalDocumentPage.js';

/**
 * Stories for the migrated LegalDocumentPage (#1007, DS #1137), adapted
 * from design-system `main` beside the page copy; they run in the web
 * host's Storybook, which globs @eciperay/client stories since #1033.
 * The three DS states carry over (privacy policy, terms, wide) because
 * the stories are the page's contract: one page parameterized by its
 * content props, each story passing a different document into the same
 * frame. Adaptation: the DS theme global is not carried over (host
 * Storybook supplies its own); Wide renders unconstrained.
 */
const meta: Meta<typeof LegalDocumentPage> = {
  title: 'Pages/LegalDocumentPage',
  component: LegalDocumentPage,
};

export default meta;
type Story = StoryObj<typeof LegalDocumentPage>;

export const PrivacyPolicy: Story = {
  render: () => (
    <>
      <LegalDocumentPage {...legalPrivacyFixture} footer={eciperayFooterFixture} />
    </>
  ),
};

export const TermsOfService: Story = {
  render: () => (
    <>
      <LegalDocumentPage {...legalTermsFixture} footer={eciperayFooterFixture} />
    </>
  ),
};

/** The privacy document unconstrained, for checking the wide-web prose layout. */
export const Wide: Story = {
  render: () => (
    <LegalDocumentPage {...legalPrivacyFixture} footer={eciperayFooterFixture} />
  ),
};
