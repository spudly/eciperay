import type {Meta, StoryObj} from '@storybook/react-native';
import type {ComponentProps} from 'react';

import {ImportImageScreen} from './ImportImageScreen';

/**
 * Stories for ImportImageScreen (#1128 tranche 6 backfill): the
 * import-image screen wires the design system's ImportImagePage
 * to the device camera / photo library and the image import
 * endpoint. No import starts until a pick is made (the story
 * passes no shared-image params), so the settled story is the
 * page's pick options at rest; picking and importing stay
 * covered by the screen's tests. The navigation prop is an
 * inert stand-in: navigation only follows a successful import.
 */
const meta: Meta<typeof ImportImageScreen> = {
  title: 'Hosts/Native/ImportImageScreen',
  component: ImportImageScreen,
};

export default meta;
type Story = StoryObj<typeof ImportImageScreen>;

type ScreenProps = ComponentProps<typeof ImportImageScreen>;

const storyRoute = {
  key: 'ImportImage-story',
  name: 'ImportImage',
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

export const PickOptions: Story = {
  render: () => (
    <ImportImageScreen
      route={storyRoute}
      navigation={storyNavigation}
    />
  ),
};
