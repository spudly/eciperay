import type {Meta, StoryObj} from '@storybook/react-vite';

import {RouteErrorPage} from './RouteErrorPage.js';
import {eciperayFooterFixture} from './tagsFixtures.js';

/**
 * Stories for the migrated RouteErrorPage (#1019, DS #1137), adapted
 * from design-system `main` beside the page copy; they run in the web
 * host's Storybook (#1033).
 */
const meta: Meta<typeof RouteErrorPage> = {
  title: 'Pages/RouteErrorPage',
  component: RouteErrorPage,
};

export default meta;
type Story = StoryObj<typeof RouteErrorPage>;

export const NotFound: Story = {
  render: () => (
    <RouteErrorPage footer={eciperayFooterFixture} variant="notFound" />
  ),
};

export const ErrorState: Story = {
  render: () => (
    <RouteErrorPage footer={eciperayFooterFixture} variant="error" />
  ),
};

/** With a host-supplied recovery action (#765): a retry Button beside the home link. */
export const WithAction: Story = {
  render: () => (
    <RouteErrorPage
      footer={eciperayFooterFixture}
      variant="error"
      action={{
        label: 'Try again',
        onPress: () => {
          /* noop */
        },
      }}
    />
  ),
};
