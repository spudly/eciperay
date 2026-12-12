import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {
  legalPrivacyFixture,
  legalTermsFixture,
} from './legalDocumentFixtures.js';
import {LegalDocumentPage} from './LegalDocumentPage.js';

/**
 * Stories for the migrated LegalDocumentPage (#1007, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/LegalDocumentPage.stories.tsx) beside the
 * page copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there (#1033).
 * The DS stories' three states carry over — the privacy policy,
 * the terms of service, and the wide rendering — because the
 * two stories are the point of the page's contract: the privacy
 * policy and the terms of service are one page parameterized by
 * its content props, so each story passes a different document
 * (title, last-updated line, sections) into the same frame.
 *
 * Adaptation: the DS stories' theme global is a DS-Storybook
 * control with no host equivalent, so it is not carried over;
 * the host Storybook supplies its own theme handling. The Wide
 * story renders the same page unconstrained, which is what
 * checks the prose column's 768px cap and centering on a wide
 * viewport.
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
