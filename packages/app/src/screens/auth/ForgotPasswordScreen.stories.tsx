import type {Meta, StoryObj} from '@storybook/react-native';

import {ForgotPasswordScreen} from './ForgotPasswordScreen';

/**
 * Stories for ForgotPasswordScreen (#1128 tranche 7 backfill):
 * the screen wires the design system's ForgotPasswordPage to the
 * Supabase password-reset call. The story renders the form at
 * rest — no reset is requested until the viewer submits — so the
 * settled story is the empty form; submission and the success
 * alert stay covered by the screen's tests. The navigation prop
 * is an inert stand-in: nothing at rest goes back.
 */
const meta: Meta<typeof ForgotPasswordScreen> = {
  title: 'Hosts/Native/ForgotPasswordScreen',
  component: ForgotPasswordScreen,
};

export default meta;
type Story = StoryObj<typeof ForgotPasswordScreen>;

const storyNavigation = {
  goBack: () => {
    // Inert: the story has no stack to go back in.
  },
};

export const Form: Story = {
  render: () => <ForgotPasswordScreen navigation={storyNavigation} />,
};
