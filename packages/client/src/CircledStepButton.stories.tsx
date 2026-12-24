import type {Meta, StoryObj} from '@storybook/react-vite';

import {CircledStepButton} from './CircledStepButton.js';

/**
 * Stories for CircledStepButton (#1016): the circled stepper button copied
 * into the host with RecipeDetailPage.
 */
const noop = () => {
  /* noop */
};

const meta: Meta<typeof CircledStepButton> = {
  title: 'Components/CircledStepButton',
  component: CircledStepButton,
};

export default meta;
type Story = StoryObj<typeof CircledStepButton>;

export const Increase: Story = {
  args: {direction: 'increase', disabled: false, accessibilityLabel: 'Increase servings', onPress: noop},
};
export const Decrease: Story = {
  args: {direction: 'decrease', disabled: false, accessibilityLabel: 'Decrease servings', onPress: noop},
};
