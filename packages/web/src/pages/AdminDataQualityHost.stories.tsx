import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {AdminDataQualityHost} from './AdminDataQualityHost.js';

/**
 * Stories for AdminDataQualityHost (#1128 tranche 4 backfill):
 * the host feeds the @eciperay/client AdminDataQualityPage the
 * admin data-quality queue from the API and wires its action
 * callbacks to the action endpoints. Storybook has no API
 * server, so the queue query fails and the settled story shows
 * the page in its empty/loading-settled state; the populated
 * queue and the per-row actions are covered by the host's
 * MSW-backed tests.
 */
const meta: Meta<typeof AdminDataQualityHost> = {
  title: 'Hosts/Web/Pages/AdminDataQualityHost',
  component: AdminDataQualityHost,
};

export default meta;
type Story = StoryObj<typeof AdminDataQualityHost>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

export const QueueUnavailable: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AdminDataQualityHost />
    </QueryClientProvider>
  ),
};
