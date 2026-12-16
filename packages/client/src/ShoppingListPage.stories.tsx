import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState, type FC} from 'react';

import {ShoppingListPage, type ShoppingListPageLine} from './ShoppingListPage.js';
import {eciperayFooterFixture} from './tagsFixtures.js';
import {shoppingListFixture} from './tranche2PageFixtures.js';

/**
 * Stories for the migrated ShoppingListPage (#1020, DS #1137), adapted
 * from design-system `main` beside the page copy; they run in the web
 * host's Storybook (#1033). Check-off state is held by the story, as
 * the app screen holds it.
 */
const meta: Meta<typeof ShoppingListPage> = {
  title: 'Pages/ShoppingListPage',
  component: ShoppingListPage,
};

export default meta;
type Story = StoryObj<typeof ShoppingListPage>;

const List: FC = () => {
  const [lines, setLines] = useState<ShoppingListPageLine[]>(
    shoppingListFixture.lines,
  );
  return (
    <ShoppingListPage
      footer={eciperayFooterFixture}
      lines={lines}
      onToggleLine={key => {
        setLines(current =>
          current.map(line =>
            line.key === key ? {...line, isChecked: !line.isChecked} : line,
          ),
        );
      }}
    />
  );
};

export const Default: Story = {render: () => <List />};

export const Loading: Story = {
  render: () => (
    <ShoppingListPage
      footer={eciperayFooterFixture}
      lines={[]}
      loading
      onToggleLine={() => {
        /* noop */
      }}
    />
  ),
};

export const Empty: Story = {
  render: () => (
    <ShoppingListPage
      footer={eciperayFooterFixture}
      lines={[]}
      onToggleLine={() => {
        /* noop */
      }}
    />
  ),
};
