import type {Meta, StoryObj} from '@storybook/react-vite';
import {Text} from 'tamagui';

import {eciperayFooterFixture} from './manualEntryFixtures.js';
import {ManualEntryPage} from './ManualEntryPage.js';

/**
 * Stories for the migrated ManualEntryPage (#1008, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/ManualEntryPage.stories.tsx) beside the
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
 * instead — the story's subject is the shell: the "Manual
 * Entry" heading, the container, and the single footer. Footer
 * ownership follows the DS story's rule: the OUTER page owns
 * the one footer in the composition.
 */
const meta: Meta<typeof ManualEntryPage> = {
  title: 'Pages/ManualEntryPage',
  component: ManualEntryPage,
};

export default meta;
type Story = StoryObj<typeof ManualEntryPage>;

export const Default: Story = {
  render: () => (
    <>
      <ManualEntryPage footer={eciperayFooterFixture}>
        <Text>Recipe form (host-composed)</Text>
      </ManualEntryPage>
    </>
  ),
};
