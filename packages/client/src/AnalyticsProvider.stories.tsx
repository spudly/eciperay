import {Text} from '@spudly/ui/widgets/data/Text';
import type {Meta, StoryObj} from '@storybook/react-vite';
import type {FC} from 'react';

import {AnalyticsProvider, useAnalytics} from './AnalyticsProvider.js';
import {
  createAnalytics,
  createNoopAnalyticsAdapter,
} from './createAnalytics.js';

/**
 * Stories for AnalyticsProvider (#1128 tranche 2 backfill): the
 * provider hands its analytics client to descendants through context;
 * the story's consumer reads it back with useAnalytics and renders the
 * platform it was created for. The client is the noop adapter, so
 * nothing is reported. They run in the web host's Storybook, which
 * globs @eciperay/client stories since #1033.
 */
const meta: Meta<typeof AnalyticsProvider> = {
  title: 'Providers/AnalyticsProvider',
  component: AnalyticsProvider,
};

export default meta;
type Story = StoryObj<typeof AnalyticsProvider>;

const PlatformProbe: FC = () => {
  const analytics = useAnalytics();
  return <Text>Analytics platform: {analytics.platform}</Text>;
};

export const Web: Story = {
  render: () => (
    <AnalyticsProvider
      analytics={createAnalytics(createNoopAnalyticsAdapter(), 'web')}
    >
      <PlatformProbe />
    </AnalyticsProvider>
  ),
};

export const Android: Story = {
  render: () => (
    <AnalyticsProvider
      analytics={createAnalytics(createNoopAnalyticsAdapter(), 'android')}
    >
      <PlatformProbe />
    </AnalyticsProvider>
  ),
};
