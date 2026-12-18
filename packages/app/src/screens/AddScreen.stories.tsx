import type {Meta, StoryObj} from '@storybook/react-native';

import {AddScreen} from './AddScreen';

/**
 * Stories for AddScreen (#1128 tranche 5 backfill): the Add
 * tab's menu screen supplies the five add-recipe options
 * (labels and descriptions through the Lingui catalogs) to the
 * @eciperay/client AddRecipeMenuPage, with each option carrying
 * its in-app deep link. It needs no providers beyond the
 * Storybook preview's i18n stack, and renders the full menu at
 * rest.
 */
const meta: Meta<typeof AddScreen> = {
  title: 'Hosts/Native/AddScreen',
  component: AddScreen,
};

export default meta;
type Story = StoryObj<typeof AddScreen>;

export const Menu: Story = {};
