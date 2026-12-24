import type {Meta, StoryObj} from '@storybook/react-vite';

import {RatingStars} from './RatingStars.js';

/**
 * Stories for RatingStars (#1016): the star-rating display copied into the
 * host with RecipeDetailPage.
 */
const meta: Meta<typeof RatingStars> = {
  title: 'Components/RatingStars',
  component: RatingStars,
};

export default meta;
type Story = StoryObj<typeof RatingStars>;

export const Rated: Story = {args: {rating: 4}};
export const Unrated: Story = {args: {rating: null}};
