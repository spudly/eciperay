import type {Meta, StoryObj} from '@storybook/react-native';
import type {ComponentProps} from 'react';

import {ImportUrlScreen} from './ImportUrlScreen';

/**
 * Stories for ImportUrlScreen (#1128 tranche 6 backfill): the
 * import-URL screen wires the design system's ImportUrlPage to
 * the URL import endpoint. No import starts until the form is
 * submitted (the story passes no shared-URL params), so the
 * settled story is the empty URL form at rest; importing stays
 * covered by the screen's tests. The navigation prop is an
 * inert stand-in: navigation only follows a successful import.
 */
const meta: Meta<typeof ImportUrlScreen> = {
  title: 'Hosts/Native/ImportUrlScreen',
  component: ImportUrlScreen,
};

export default meta;
type Story = StoryObj<typeof ImportUrlScreen>;

type ScreenProps = ComponentProps<typeof ImportUrlScreen>;

const storyRoute = {
  key: 'ImportUrl-story',
  name: 'ImportUrl',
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
    <ImportUrlScreen
      route={storyRoute}
      navigation={storyNavigation}
    />
  ),
};
