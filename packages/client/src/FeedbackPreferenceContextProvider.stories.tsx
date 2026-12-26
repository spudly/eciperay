import {Button} from '@spudly/ui/widgets/actions/Button';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Text} from '@spudly/ui/widgets/data/Text';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState, type FC} from 'react';

import {FeedbackPreferenceContextProvider} from './FeedbackPreferenceContextProvider.js';
import {useFeedbackShortcutEnabled} from './feedbackPreferenceContext.js';

/**
 * Stories for FeedbackPreferenceContextProvider (#1128 tranche 2
 * backfill): the provider carries the feedback-shortcut preference
 * (enabled + its setter) to descendants; the story's consumer reads
 * it with useFeedbackShortcutEnabled and toggles it. They run in the
 * web host's Storybook, which globs @eciperay/client stories since
 * #1033.
 */
const meta: Meta<typeof FeedbackPreferenceContextProvider> = {
  title: 'Providers/FeedbackPreferenceContextProvider',
  component: FeedbackPreferenceContextProvider,
};

export default meta;
type Story = StoryObj<typeof FeedbackPreferenceContextProvider>;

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

const ToggleDemo: FC<{initialEnabled: boolean}> = ({initialEnabled}) => {
  const [enabled, setEnabled] = useState(initialEnabled);
  return (
    <FeedbackPreferenceContextProvider
      enabled={enabled}
      setEnabled={setEnabled}
    >
      <PreferenceProbe />
    </FeedbackPreferenceContextProvider>
  );
};

export const Disabled: Story = {
  render: () => <ToggleDemo initialEnabled={false} />,
};

export const Enabled: Story = {
  render: () => <ToggleDemo initialEnabled />,
};
