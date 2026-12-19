import type {Meta, StoryObj} from '@storybook/react-vite';
import {Text} from 'tamagui';

import {eciperayFooterFixture} from './manualEntryFixtures.js';
import {ManualEntryPage} from './ManualEntryPage.js';

/**
 * Stories for the migrated ManualEntryPage (#1008, DS #1137), adapted
 * from design-system `main` beside the page copy; they run in the web
 * host's Storybook (#991), which globs @eciperay/client stories since
 * #1033. Adaptation: the DS story composes RecipeFormPage as the
 * shell's children, but in the host the form is host-composed (web's
 * RecipeFormHost / native's RecipeForm, neither a client module), so a
 * placeholder fills the content slot — the subject is the shell
 * (heading, container, single footer; OUTER page owns the one footer).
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
