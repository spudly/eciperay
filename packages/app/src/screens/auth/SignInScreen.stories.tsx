import type {Meta, StoryObj} from '@storybook/react-native';

import {SignInScreen} from './SignInScreen';

/**
 * Stories for SignInScreen (#1128 tranche 7 backfill): the
 * screen wires the design system's SignInPage to the Supabase
 * sign-in call and the post-sign-in user sync. The story renders
 * the form at rest — no sign-in is attempted until the viewer
 * submits — so the settled story is the empty form; submission
 * and failure alerts stay covered by the screen's tests.
 */
const meta: Meta<typeof SignInScreen> = {
  title: 'Hosts/Native/SignInScreen',
  component: SignInScreen,
};

export default meta;
type Story = StoryObj<typeof SignInScreen>;

export const Form: Story = {
  render: () => <SignInScreen />,
};
