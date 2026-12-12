import type {Meta, StoryObj} from '@storybook/react-vite';
import {Text} from 'tamagui';

import {eciperayFooterFixture} from './editRecipeFixtures.js';
import {EditRecipePage} from './EditRecipePage.js';

/**
 * Stories for the migrated EditRecipePage (#998, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/EditRecipePage.stories.tsx) beside the
 * page copy; they run in the web host's Storybook (#991), which
 * globs @eciperay/client stories since the pages moved there
 * (#1033).
 *
 * Adaptation: the DS story composes the DS RecipeFormPage as
 * the shell's children, driven by the DS's recipe-form story
 * props. In the host, the form is host-composed children by
 * design (web's RecipeFormHost / native's RecipeForm, neither
 * of which is a client module), so the story renders a
 * representative form placeholder in the shell's content slot
 * instead — the story's subject is the shell: the "Edit Recipe"
 * heading, the container, and the single footer. Footer
 * ownership follows the DS story's rule: the OUTER page owns
 * the one footer in the composition.
 */
const meta: Meta<typeof EditRecipePage> = {
  title: 'Pages/EditRecipePage',
  component: EditRecipePage,
};

export default meta;
type Story = StoryObj<typeof EditRecipePage>;

const RECIPE_FORM_LABEL = 'Recipe form (host-composed)';

export const Default: Story = {
  render: () => (
    <>
      <EditRecipePage footer={eciperayFooterFixture}>
        <Text>{RECIPE_FORM_LABEL}</Text>
      </EditRecipePage>
    </>
  ),
};
