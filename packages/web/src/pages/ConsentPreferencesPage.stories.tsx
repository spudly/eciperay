import type {Meta, StoryObj} from '@storybook/react-vite';

import {ConsentPreferencesPage} from './ConsentPreferencesPage.js';
import {eciperayFooterFixture} from './consentPreferencesFixtures.js';

/**
 * Stories for the migrated ConsentPreferencesPage (#996, DS #1137),
 * copied from spudly/design-system `main` beside the host page copy;
 * they run in this host's web Storybook (#991).
 */
const meta: Meta<typeof ConsentPreferencesPage> = {
  title: 'Pages/ConsentPreferencesPage',
  component: ConsentPreferencesPage,
};

export default meta;
type Story = StoryObj<typeof ConsentPreferencesPage>;

const actions = {
  onAccept: () => {
    /* noop */
  },
  onDecline: () => {
    /* noop */
  },
  onWithdraw: () => {
    /* noop */
  },
};

export const Accepted: Story = {
  render: () => (
    <>
      <ConsentPreferencesPage
        footer={eciperayFooterFixture}
        currentChoice="accepted"
        {...actions}
      />
    </>
  ),
};

export const Loading: Story = {
  render: () => (
    <>
      <ConsentPreferencesPage
        footer={eciperayFooterFixture}
        currentChoice={null}
        {...actions}
        loading
      />
    </>
  ),
};

export const NotSet: Story = {
  render: () => (
    <>
      <ConsentPreferencesPage
        footer={eciperayFooterFixture}
        currentChoice={null}
        {...actions}
      />
    </>
  ),
};
