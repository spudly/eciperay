import type {Meta, StoryObj} from '@storybook/react-native';

import {SignUpScreen} from './SignUpScreen';

/**
 * Stories for SignUpScreen (#1128 tranche 7 backfill): the
 * screen wires the design system's SignUpPage to the Supabase
 * sign-up call and the post-sign-up user sync. The story renders
 * the form at rest — no account is created until the viewer
 * submits — so the settled story is the empty form; submission
 * and the confirm-email path stay covered by the screen's tests.
 */
const meta: Meta<typeof SignUpScreen> = {
  title: 'Hosts/Native/SignUpScreen',
  component: SignUpScreen,
};

export default meta;
type Story = StoryObj<typeof SignUpScreen>;

export const Form: Story = {
  render: () => <SignUpScreen />,
};
