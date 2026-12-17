import type {Meta, StoryObj} from '@storybook/react-vite';

import {AdminPage} from './AdminPage.js';
import {eciperayFooterFixture} from './tagsFixtures.js';
import {
  adminLandingNavFixture,
  adminPageFixture,
} from './tranche2PageFixtures.js';

/**
 * Stories for the migrated AdminPage (#1023, DS #1137), adapted from
 * design-system `main` beside the page copy; they run in the web
 * host's Storybook (#1033).
 */
const meta: Meta<typeof AdminPage> = {
  title: 'Pages/AdminPage',
  component: AdminPage,
};

export default meta;
type Story = StoryObj<typeof AdminPage>;

export const WithSections: Story = {
  render: () => (
    <AdminPage
      footer={eciperayFooterFixture}
      adminNav={adminLandingNavFixture}
      sections={adminPageFixture.sections}
    />
  ),
};

export const Empty: Story = {
  render: () => (
    <AdminPage
      footer={eciperayFooterFixture}
      adminNav={adminLandingNavFixture}
      sections={[]}
    />
  ),
};

export const WithoutNav: Story = {
  render: () => (
    <AdminPage
      footer={eciperayFooterFixture}
      sections={adminPageFixture.sections}
    />
  ),
};
