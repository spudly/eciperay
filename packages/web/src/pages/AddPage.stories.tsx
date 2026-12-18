import type {Meta, StoryObj} from '@storybook/react-vite';

import {AddPage} from './AddPage.js';

/**
 * Stories for AddPage (#1128 tranche 4 backfill): the /add menu
 * page supplies the five add-recipe options (labels and
 * descriptions through the Lingui catalogs) to the
 * @eciperay/client AddRecipeMenuPage. It needs no providers
 * beyond the Storybook preview's i18n stack, and renders the
 * full menu at rest.
 */
const meta: Meta<typeof AddPage> = {
  title: 'Hosts/Web/Pages/AddPage',
  component: AddPage,
};

export default meta;
type Story = StoryObj<typeof AddPage>;

export const Menu: Story = {};
