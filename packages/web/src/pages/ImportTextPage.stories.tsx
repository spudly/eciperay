import {
  AnalyticsProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {MemoryRouter} from 'react-router-dom';

import {ImportTextPage} from './ImportTextPage.js';

/**
 * Stories for ImportTextPage (#1128 tranche 4 backfill): the page renders the @eciperay/client ImportTextPage with its optional source-URL field and wires submission to the text import endpoint.
 * The analytics provider carries a noop client, so no story
 * performs network, storage, or reporting work; submitting an
 * import stays covered by the page's tests.
 */
const meta: Meta<typeof ImportTextPage> = {
  title: 'Hosts/Web/Pages/ImportTextPage',
  component: ImportTextPage,
};

export default meta;
type Story = StoryObj<typeof ImportTextPage>;

const storyAnalytics = createAnalytics(
  createNoopAnalyticsAdapter(),
  'web',
);

export const Form: Story = {
  render: () => (
    <AnalyticsProvider analytics={storyAnalytics}>
      <MemoryRouter>
        <ImportTextPage />
      </MemoryRouter>
    </AnalyticsProvider>
  ),
};
