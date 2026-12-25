import type {Meta, StoryObj} from '@storybook/react-vite';
import {Text} from 'tamagui';

import {eciperayFooterFixture} from './editRecipeFixtures.js';
import {EditRecipePage} from './EditRecipePage.js';

/**
 * Stories for the migrated EditRecipePage (#998, DS #1137), carried over
 * from design-system `main` beside the page copy; they run in the web host's
 * Storybook (#991), which globs @eciperay/client stories since #1033.
 * Adaptation: the DS story composes RecipeFormPage as the shell's
 * children, but in the host the form is host-composed (web's
 * RecipeFormHost / native's RecipeForm, neither a client module), so a
 * placeholder fills the content slot — the subject is the shell (heading,
 * container, single footer; the OUTER page owns the one footer).
 */
const meta: Meta<typeof EditRecipePage> = {
  title: 'Pages/EditRecipePage',
  component: EditRecipePage,
};

export default meta;
type Story = StoryObj<typeof EditRecipePage>;

export const Default: Story = {
  render: () => (
    <>
      <EditRecipePage footer={eciperayFooterFixture}>
        <Text>Recipe form (host-composed)</Text>
      </EditRecipePage>
    </>
  ),
};
