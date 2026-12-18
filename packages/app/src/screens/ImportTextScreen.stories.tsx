import type {Meta, StoryObj} from '@storybook/react-native';
import type {ComponentProps} from 'react';

import {ImportTextScreen} from './ImportTextScreen';

/**
 * Stories for ImportTextScreen (#1128 tranche 6 backfill): the
 * import-text screen wires the design system's ImportTextPage
 * (plus its host-owned source-URL field) to the text import
 * endpoint. No import starts until the form is submitted (the
 * story passes no shared-text params), so the settled story is
 * the empty import form at rest; importing stays covered by the
 * screen's tests. The navigation prop is an inert stand-in:
 * navigation only follows a successful import.
 */
const meta: Meta<typeof ImportTextScreen> = {
  title: 'Hosts/Native/ImportTextScreen',
  component: ImportTextScreen,
};

export default meta;
type Story = StoryObj<typeof ImportTextScreen>;

type ScreenProps = ComponentProps<typeof ImportTextScreen>;

const storyRoute = {
  key: 'ImportText-story',
  name: 'ImportText',
  params: undefined,
} as unknown as ScreenProps['route'];

const storyNavigation = {
  goBack: () => {
    // Inert: the story has no stack to leave.
  },
  navigate: () => {
    // Inert: the story has no stack to navigate.
  },
  setOptions: () => {
    // Inert: the story has no header to configure.
  },
} as unknown as ScreenProps['navigation'];

export const Form: Story = {
  render: () => (
    <ImportTextScreen
      route={storyRoute}
      navigation={storyNavigation}
    />
  ),
};
