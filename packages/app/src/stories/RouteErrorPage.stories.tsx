import {RouteErrorPage} from '@eciperay/client/RouteErrorPage';
import type {Meta, StoryObj} from '@storybook/react-native';

/**
 * Seed stories for the host React Native Storybook (#991): they prove the
 * on-device Storybook + Chromatic wiring renders a real page surface, and they
 * are the pattern the DS #1137 per-page migrations follow — each migrated
 * page's native stories move into this host beside its screens (src/screens)
 * and run here. This is the native counterpart of the web host's RouteErrorView
 * stories: RouteErrorPage is the page the web host wraps, rendered here with
 * the host's established copy.
 */
const meta: Meta<typeof RouteErrorPage> = {
  title: 'Hosts/Native/RouteErrorPage',
  component: RouteErrorPage,
};

export default meta;
type Story = StoryObj<typeof RouteErrorPage>;

export const NotFound: Story = {
  args: {
    variant: 'notFound',
    title: 'Page not found',
    message: "The page you're looking for doesn't exist or may have moved.",
  },
};

export const Error: Story = {
  args: {
    variant: 'error',
    title: 'Something went wrong',
    message: 'An unexpected error occurred while loading this page.',
  },
};
