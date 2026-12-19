import type {Meta, StoryObj} from '@storybook/react-vite';

import {makeRecipeDetail} from '../test/fixtures/recipe.js';

import {PrintRecipeSheet} from './PrintRecipeSheet.js';

/**
 * Stories for PrintRecipeSheet (#1128 tranche 3 backfill): the
 * print-only recipe sheet (#1065) mounts only for printing (on
 * beforeprint / a print media change), so in normal viewing —
 * including Storybook — it renders nothing by design; the sheet
 * itself is exercised by PrintRecipeSheet's tests, which fire
 * beforeprint and assert the portaled clean recipe format.
 */
const meta: Meta<typeof PrintRecipeSheet> = {
  title: 'Hosts/Web/PrintRecipeSheet',
  component: PrintRecipeSheet,
};

export default meta;
type Story = StoryObj<typeof PrintRecipeSheet>;

export const NotPrinting: Story = {
  args: {recipe: makeRecipeDetail()},
};
