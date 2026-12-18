import type {Meta, StoryObj} from '@storybook/react-native';

import {
  DiscoveryDeckView,
  type DiscoveryDeckItem,
} from './DiscoveryDeckView';

/**
 * Stories for DiscoveryDeckView (#1128 tranche 5 backfill): the
 * native discovery deck's view renders one card at a time from
 * React Native primitives and reports bare intents; the screen
 * owns the feed and the signals. The stories pass a fixture card
 * and inert handlers, so the card, loading, error, and exhausted
 * states all render with no network work; the deck's behavior
 * stays covered by the view's tests.
 */
const meta: Meta<typeof DiscoveryDeckView> = {
  title: 'Hosts/Native/DiscoveryDeckView',
  component: DiscoveryDeckView,
};

export default meta;
type Story = StoryObj<typeof DiscoveryDeckView>;

const storyItem: DiscoveryDeckItem = {
  id: 'recipe-1',
  title: 'Pasta Night',
  subtitle: 'By Pat Public',
  imageUrl: null,
  href: 'https://www.eciperay.com/recipe/recipe-1/pasta-night',
};

const inertHandlers = {
  onRetry: () => {
    // Inert: the story has no feed to retry.
  },
  onLike: () => {
    // Inert: the story has no deck to advance.
  },
  onDislike: () => {
    // Inert: the story has no deck to advance.
  },
  onSkip: () => {
    // Inert: the story has no deck to advance.
  },
  onOpenDetail: () => {
    // Inert: the story has no navigation to open.
  },
  onClose: () => {
    // Inert: the story has no navigation to leave through.
  },
};

export const Card: Story = {
  args: {
    item: storyItem,
    isLoading: false,
    errorMessage: null,
    ...inertHandlers,
  },
};

export const Loading: Story = {
  args: {
    item: null,
    isLoading: true,
    errorMessage: null,
    ...inertHandlers,
  },
};

export const Error: Story = {
  args: {
    item: null,
    isLoading: false,
    errorMessage: 'The discovery feed could not be loaded.',
    ...inertHandlers,
  },
};

export const Empty: Story = {
  args: {
    item: null,
    isLoading: false,
    errorMessage: null,
    ...inertHandlers,
  },
};
