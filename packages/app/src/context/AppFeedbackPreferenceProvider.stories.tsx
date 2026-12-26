import {useFeedbackShortcutEnabled} from '@eciperay/client';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Text} from '@spudly/ui/widgets/data/Text';
import type {Meta, StoryObj} from '@storybook/react-native';
import type {FC} from 'react';

import {AppFeedbackPreferenceProvider} from './AppFeedbackPreferenceProvider';

/**
 * Stories for AppFeedbackPreferenceProvider (#1128 tranche 5
 * backfill): the app host's feedback-preference provider reads
 * the persisted shortcut preference from the app's storage and
 * carries it (enabled + its setter) to descendants through the
 * client context. The story's consumer reads it with
 * useFeedbackShortcutEnabled and toggles it; the provider starts
 * settled disabled until its storage read resolves, so no story
 * performs network work.
 */
const meta: Meta<typeof AppFeedbackPreferenceProvider> = {
  title: 'Hosts/Native/AppFeedbackPreferenceProvider',
  component: AppFeedbackPreferenceProvider,
};

export default meta;
type Story = StoryObj<typeof AppFeedbackPreferenceProvider>;

const PreferenceProbe: FC = () => {
  const {enabled, setEnabled} = useFeedbackShortcutEnabled();
  return (
    <Col gap="s">
      <Text>
        {enabled
          ? 'Feedback shortcut is enabled'
          : 'Feedback shortcut is disabled'}
      </Text>
      <Button
        onPress={() => {
          setEnabled(!enabled);
        }}
      >
        {enabled ? 'Disable shortcut' : 'Enable shortcut'}
      </Button>
    </Col>
  );
};

export const Preference: Story = {
  render: () => (
    <AppFeedbackPreferenceProvider>
      <PreferenceProbe />
    </AppFeedbackPreferenceProvider>
  ),
};
