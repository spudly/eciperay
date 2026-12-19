import type {Meta, StoryObj} from '@storybook/react-vite';

import {PrivacyPolicyPage} from './PrivacyPolicyPage.js';

/**
 * Stories for PrivacyPolicyPage (#1128 tranche 8 backfill): the static
 * legal page builds its sections from the Lingui catalogs and
 * renders the design system's LegalDocumentPage inside its
 * frame. It needs no providers beyond the Storybook preview's
 * i18n stack, and renders the full document at rest.
 */
const meta: Meta<typeof PrivacyPolicyPage> = {
  title: 'Hosts/Web/Pages/PrivacyPolicyPage',
  component: PrivacyPolicyPage,
};

export default meta;
type Story = StoryObj<typeof PrivacyPolicyPage>;

export const Document: Story = {};
