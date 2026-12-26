import {Text} from '@spudly/ui/widgets/data/Text';
import type {Meta, StoryObj} from '@storybook/react-vite';
import type {FC} from 'react';

import {FeedbackPreferenceProvider} from './FeedbackPreferenceProvider.js';
import {useFeedbackShortcutEnabled} from './feedbackPreferenceContext.js';

/**
 * Stories for FeedbackPreferenceProvider (#1128 tranche 2 backfill):
 * the storage-backed provider for the feedback-shortcut preference —
 * the stories pass initialEnabled, so no stored value is read and
 * nothing is persisted, and the consumer reads the settled preference
 * with useFeedbackShortcutEnabled. They run in the web host's
 * Storybook, which globs @eciperay/client stories since #1033.
 */
const meta: Meta<typeof FeedbackPreferenceProvider> = {
  title: 'Providers/FeedbackPreferenceProvider',
  component: FeedbackPreferenceProvider,
};

export default meta;
type Story = StoryObj<typeof FeedbackPreferenceProvider>;

const PreferenceProbe: FC = () => {
  const {enabled} = useFeedbackShortcutEnabled();
  return (
    <Text>
      {enabled
        ? 'Feedback shortcut is enabled'
        : 'Feedback shortcut is disabled'}
    </Text>
  );
};

export const Enabled: Story = {
  render: () => (
    <FeedbackPreferenceProvider initialEnabled>
      <PreferenceProbe />
    </FeedbackPreferenceProvider>
  ),
};

export const Disabled: Story = {
  render: () => (
    <FeedbackPreferenceProvider initialEnabled={false}>
      <PreferenceProbe />
    </FeedbackPreferenceProvider>
  ),
};
