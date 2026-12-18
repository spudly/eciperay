import {
  AnalyticsProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {MemoryRouter} from 'react-router-dom';

import {ImportUrlPage} from './ImportUrlPage.js';

/**
 * Stories for ImportUrlPage (#1128 tranche 4 backfill): the page renders the @eciperay/client ImportUrlPage and wires submission to the URL import endpoint, including the duplicate-warning resubmit.
 * The analytics provider carries a noop client, so no story
 * performs network, storage, or reporting work; submitting an
 * import stays covered by the page's tests.
 */
const meta: Meta<typeof ImportUrlPage> = {
  title: 'Hosts/Web/Pages/ImportUrlPage',
  component: ImportUrlPage,
};

export default meta;
type Story = StoryObj<typeof ImportUrlPage>;

const storyAnalytics = createAnalytics(
  createNoopAnalyticsAdapter(),
  'web',
);

export const Form: Story = {
  render: () => (
    <AnalyticsProvider analytics={storyAnalytics}>
      <MemoryRouter>
        <ImportUrlPage />
      </MemoryRouter>
    </AnalyticsProvider>
  ),
};
