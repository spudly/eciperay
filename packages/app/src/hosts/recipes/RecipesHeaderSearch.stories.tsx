import type {Meta, StoryObj} from '@storybook/react-native';
import {useState, type FC} from 'react';

import {
  RecipesHeaderSearchField,
  RecipesHeaderSearchToggle,
} from './RecipesHeaderSearch';

/**
 * Stories for RecipesHeaderSearch (#1128 tranche 5 backfill):
 * the Recipes list's header search — a collapsed "Search"
 * pressable that expands to the controlled field driving the
 * screen's one search state (#888). The stories hold the
 * expansion and the term in local state exactly as the screen
 * does, so both the toggle and the expanded field render with
 * no network work; the blur-collapse rules stay covered by the
 * host's tests.
 */
const meta: Meta<typeof RecipesHeaderSearchToggle> = {
  title: 'Hosts/Native/RecipesHeaderSearch',
  component: RecipesHeaderSearchToggle,
};

export default meta;
type Story = StoryObj<typeof RecipesHeaderSearchToggle>;

const HeaderSearchDemo: FC<{initiallyExpanded: boolean}> = ({
  initiallyExpanded,
}) => {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [search, setSearch] = useState('');
  if (!expanded) {
    return (
      <RecipesHeaderSearchToggle
        onExpand={() => {
          setExpanded(true);
        }}
      />
    );
  }
  return (
    <RecipesHeaderSearchField
      search={search}
      onSearchChange={setSearch}
      onCollapse={() => {
        setExpanded(false);
      }}
    />
  );
};

export const Collapsed: Story = {
  render: () => <HeaderSearchDemo initiallyExpanded={false} />,
};

export const Expanded: Story = {
  render: () => <HeaderSearchDemo initiallyExpanded />,
};
