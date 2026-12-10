import type {Meta, StoryObj} from '@storybook/react-vite';

import {
  addRecipeMenuFixture,
  eciperayFooterFixture,
} from './addRecipeMenuFixtures.js';
import {AddRecipeMenuPage} from './AddRecipeMenuPage.js';

/**
 * Stories for the migrated AddRecipeMenuPage (#992, DS #1137),
 * copied from spudly/design-system `main` beside the page copy;
 * they run in the web host's Storybook (#991), which globs
 * @eciperay/client stories since the pages moved there (#1033).
 */
const meta: Meta<typeof AddRecipeMenuPage> = {
  title: 'Pages/AddRecipeMenuPage',
  component: AddRecipeMenuPage,
};

export default meta;
type Story = StoryObj<typeof AddRecipeMenuPage>;

export const Menu: Story = {
  render: () => (
    <>
      <AddRecipeMenuPage
        footer={eciperayFooterFixture}
        options={addRecipeMenuFixture.options}
      />
    </>
  ),
};
