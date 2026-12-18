import type {Meta, StoryObj} from '@storybook/react-vite';

import {TermsOfServicePage} from './TermsOfServicePage.js';

/**
 * Stories for TermsOfServicePage (#1128 tranche 8 backfill): the static
 * legal page builds its sections from the Lingui catalogs and
 * renders the design system's LegalDocumentPage inside its
 * frame. It needs no providers beyond the Storybook preview's
 * i18n stack, and renders the full document at rest.
 */
const meta: Meta<typeof TermsOfServicePage> = {
  title: 'Hosts/Web/Pages/TermsOfServicePage',
  component: TermsOfServicePage,
};

export default meta;
type Story = StoryObj<typeof TermsOfServicePage>;

export const Document: Story = {};
