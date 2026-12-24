import type {Meta, StoryObj} from '@storybook/react-vite';

import {CommentItem} from './CommentItem.js';

/**
 * Stories for CommentItem (#1016): the recipe comment row copied into the
 * host with RecipeDetailPage's comments view.
 */
const meta: Meta<typeof CommentItem> = {
  title: 'Components/CommentItem',
  component: CommentItem,
};

export default meta;
type Story = StoryObj<typeof CommentItem>;

export const Default: Story = {
  args: {authorName: 'Melody', body: 'Made this last night — the sauce is perfect.'},
};
