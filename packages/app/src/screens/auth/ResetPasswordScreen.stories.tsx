import type {Meta, StoryObj} from '@storybook/react-native';

import {ResetPasswordScreen} from './ResetPasswordScreen';

/**
 * Stories for ResetPasswordScreen (#1128 tranche 7 backfill):
 * the screen wires the design system's ResetPasswordPage to the
 * Supabase update-user call. The story renders the form at
 * rest — no password is submitted until the viewer acts — so the
 * settled story is the empty form; submission and completion
 * stay covered by the screen's tests. The onComplete prop is an
 * inert stand-in.
 */
const meta: Meta<typeof ResetPasswordScreen> = {
  title: 'Hosts/Native/ResetPasswordScreen',
  component: ResetPasswordScreen,
};

export default meta;
type Story = StoryObj<typeof ResetPasswordScreen>;

export const Form: Story = {
  render: () => (
    <ResetPasswordScreen
      onComplete={() => {
        // Inert: the story has no auth flow to complete.
      }}
    />
  ),
};
