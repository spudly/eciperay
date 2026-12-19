import {
  AnalyticsProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {MemoryRouter} from 'react-router-dom';

import {ImportImagePage} from './ImportImagePage.js';

/**
 * Stories for ImportImagePage (#1128 tranche 4 backfill): the page renders the @eciperay/client ImportImagePage and wires its camera / library pickers to hidden file inputs.
 * The analytics provider carries a noop client, so no story
 * performs network, storage, or reporting work; submitting an
 * import stays covered by the page's tests.
 */
const meta: Meta<typeof ImportImagePage> = {
  title: 'Hosts/Web/Pages/ImportImagePage',
  component: ImportImagePage,
};

export default meta;
type Story = StoryObj<typeof ImportImagePage>;

const storyAnalytics = createAnalytics(
  createNoopAnalyticsAdapter(),
  'web',
);

export const Form: Story = {
  render: () => (
    <AnalyticsProvider analytics={storyAnalytics}>
      <MemoryRouter>
        <ImportImagePage />
      </MemoryRouter>
    </AnalyticsProvider>
  ),
};
