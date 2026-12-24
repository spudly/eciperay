import type {Meta, StoryObj} from '@storybook/react-vite';

import {RecipeSharingView} from './RecipeSharingView.js';

/**
 * Stories for RecipeSharingView (#1016): the sharing section copied into
 * the host with RecipeDetailPage.
 */
const meta: Meta<typeof RecipeSharingView> = {
  title: 'Components/RecipeSharingView',
  component: RecipeSharingView,
};

export default meta;
type Story = StoryObj<typeof RecipeSharingView>;

const noop = () => {
  /* noop */
};

export const Default: Story = {
  args: {
    options: [
      {value: 'private', label: 'Private'},
      {value: 'public', label: 'Public'},
    ],
    value: 'private',
    onValueChange: noop,
  },
};
