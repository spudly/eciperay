import {Text} from '@spudly/ui/widgets/data/Text';
import type {Meta, StoryObj} from '@storybook/react-vite';

import {RecipeDetailFrame} from './RecipeDetailFrame.js';

/**
 * Stories for RecipeDetailFrame (#1016): the RecipeDetailPage
 * fixed-shell frame, extracted into its own module for the
 * coverage restructure.
 */
const meta: Meta<typeof RecipeDetailFrame> = {
  title: 'Components/RecipeDetailFrame',
  component: RecipeDetailFrame,
};

export default meta;
type Story = StoryObj<typeof RecipeDetailFrame>;

export const Default: Story = {
  args: {children: <Text>Frame content</Text>},
};
