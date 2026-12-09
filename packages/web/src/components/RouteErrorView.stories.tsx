import type {Meta, StoryObj} from '@storybook/react-vite';

import {RouteErrorView} from './RouteErrorView.js';

/**
 * Seed stories for the host web Storybook (#991): they prove the Storybook +
 * Chromatic wiring renders a real host component, and they are the pattern the
 * DS #1137 per-page migrations follow — each migrated page's stories move into
 * this host beside the page files and run here.
 */
const meta: Meta<typeof RouteErrorView> = {
  title: 'Hosts/Web/RouteErrorView',
  component: RouteErrorView,
};

export default meta;
type Story = StoryObj<typeof RouteErrorView>;

export const NotFound: Story = {args: {isNotFound: true}};

export const Error: Story = {args: {isNotFound: false}};

export const ErrorWithRetry: Story = {
  args: {
    isNotFound: false,
    action: {label: 'Try again', onPress: () => undefined},
  },
};
