import type {Meta, StoryObj} from '@storybook/react-vite';

import {
  addRecipeMenuFixture,
  eciperayFooterFixture,
} from './addRecipeMenuFixtures.js';
import {AddRecipeMenuPage} from './AddRecipeMenuPage.js';

/**
 * Stories for the migrated AddRecipeMenuPage (#992, DS #1137),
 * copied from spudly/design-system `main` beside the host page copy;
 * they run in this host's web Storybook (#991).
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
