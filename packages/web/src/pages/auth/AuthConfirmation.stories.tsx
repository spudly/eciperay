import type {Meta, StoryObj} from '@storybook/react-vite';

import {AuthConfirmation} from './AuthConfirmation.js';

/**
 * Stories for AuthConfirmation (#1128 tranche 8 backfill): the
 * host renders the design system's confirmation page for the
 * auth flows' post-submit states, intercepting the back link's
 * placeholder href for the caller's press callback. The story
 * passes inert copy and a no-op callback, so the settled story
 * is the confirmation at rest; the interception stays covered
 * by the host's tests.
 */
const meta: Meta<typeof AuthConfirmation> = {
  title: 'Hosts/Web/Pages/AuthConfirmation',
  component: AuthConfirmation,
};

export default meta;
type Story = StoryObj<typeof AuthConfirmation>;

export const Confirmation: Story = {
  args: {
    title: 'Email sent',
    body: 'Check your inbox — a password reset link is on its way.',
    backLabel: 'Back to sign in',
    onBackPress: () => {
      // Inert: the story has nowhere to navigate back to.
    },
  },
};
