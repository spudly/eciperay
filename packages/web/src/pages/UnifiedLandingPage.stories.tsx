import {
  AnalyticsProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
} from '@eciperay/client';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

import {UnifiedLandingPage} from './UnifiedLandingPage.js';

/**
 * Stories for UnifiedLandingPage (#1128 tranche 8 backfill):
 * the landing host renders the design system's unified landing
 * page for the guest and signed-in variants, feeding its rails
 * from the public recipe queries. The providers carry a noop
 * analytics client, so no story performs network work; under a
 * never-retrying query client
 * the rail queries fail quietly against the absent API server
 * and the settled story is the guest landing with empty rails,
 * and the signed-in variant stays covered by the page's tests.
 */
const meta: Meta<typeof UnifiedLandingPage> = {
  title: 'Hosts/Web/Pages/UnifiedLandingPage',
  component: UnifiedLandingPage,
};

export default meta;
type Story = StoryObj<typeof UnifiedLandingPage>;

const storyAnalytics = createAnalytics(
  createNoopAnalyticsAdapter(),
  'web',
);

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Guest: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AnalyticsProvider analytics={storyAnalytics}>
        <MemoryRouter initialEntries={['/']}>
          <UnifiedLandingPage variant="guest" />
        </MemoryRouter>
      </AnalyticsProvider>
    </QueryClientProvider>
  ),
};
