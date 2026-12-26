import {Text} from '@spudly/ui/widgets/data/Text';
import type {Meta, StoryObj} from '@storybook/react-vite';
import type {FC} from 'react';

import {AnalyticsErrorBoundaryProvider} from './AnalyticsErrorBoundaryProvider.js';
import {AnalyticsProvider} from './AnalyticsProvider.js';
import {
  createAnalytics,
  createNoopAnalyticsAdapter,
} from './createAnalytics.js';

/**
 * Stories for AnalyticsErrorBoundaryProvider (#1128 tranche 2
 * backfill): the analytics-connected error boundary — a descendant's
 * error is captured to analytics (the noop client here, so nothing is
 * reported) and the fallback renders instead. They run in the web
 * host's Storybook, which globs @eciperay/client stories since #1033.
 */
const meta: Meta<typeof AnalyticsErrorBoundaryProvider> = {
  title: 'Providers/AnalyticsErrorBoundaryProvider',
  component: AnalyticsErrorBoundaryProvider,
};

export default meta;
type Story = StoryObj<typeof AnalyticsErrorBoundaryProvider>;

const ThrowingChild: FC = () => {
  throw new Error('Story example error');
};

export const Healthy: Story = {
  render: () => (
    <AnalyticsProvider
      analytics={createAnalytics(createNoopAnalyticsAdapter(), 'web')}
    >
      <AnalyticsErrorBoundaryProvider
        fallback={<Text>Something went wrong</Text>}
      >
        <Text>Content inside the boundary</Text>
      </AnalyticsErrorBoundaryProvider>
    </AnalyticsProvider>
  ),
};

export const FallbackAfterError: Story = {
  render: () => (
    <AnalyticsProvider
      analytics={createAnalytics(createNoopAnalyticsAdapter(), 'web')}
    >
      <AnalyticsErrorBoundaryProvider
        fallback={<Text>Something went wrong — please reload</Text>}
      >
        <ThrowingChild />
      </AnalyticsErrorBoundaryProvider>
    </AnalyticsProvider>
  ),
};
