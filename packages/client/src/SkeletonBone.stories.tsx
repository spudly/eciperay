import type {Meta, StoryObj} from '@storybook/react-vite';

import {SkeletonBone} from './SkeletonBone.js';

/**
 * Stories for SkeletonBone (#1016): the skeleton bone copied into the host
 * with RecipeDetailPage.
 */
const meta: Meta<typeof SkeletonBone> = {
  title: 'Components/SkeletonBone',
  component: SkeletonBone,
};

export default meta;
type Story = StoryObj<typeof SkeletonBone>;

export const Default: Story = {args: {width: 120, height: 16}};
