import type {Meta, StoryObj} from '@storybook/react-vite';

import {RecipeCommentsView} from './RecipeCommentsView.js';

/**
 * Stories for RecipeCommentsView (#1016): the comments section copied into
 * the host with RecipeDetailPage.
 */
const meta: Meta<typeof RecipeCommentsView> = {
  title: 'Components/RecipeCommentsView',
  component: RecipeCommentsView,
};

export default meta;
type Story = StoryObj<typeof RecipeCommentsView>;

export const Default: Story = {
  args: {
    comments: [
      {id: 'c1', authorName: 'Melody', body: 'Made this last night — the sauce is perfect.'},
    ],
  },
};

export const Empty: Story = {args: {comments: []}};
