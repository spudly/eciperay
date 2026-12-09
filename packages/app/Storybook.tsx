import AsyncStorage from '@react-native-async-storage/async-storage';

import {view} from './.rnstorybook/storybook.requires';

// On-device Storybook root for the Eciperay host (#991), mirroring
// the design system's apps/storybook/Storybook.tsx. Browse mode shows
// the full Storybook UI; Chromatic's React Native visual testing
// drives the same `view` over WebSockets — the Chromatic CLI sets
// the EXPO_PUBLIC_STORYBOOK_* variables when it builds the app, and
// the options below turn them into the websocket configuration
// Chromatic's docs require. With the variables unset (ordinary local
// browsing) websockets stay off.
const asyncStorage = AsyncStorage as unknown as {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

const StorybookUIRoot = view.getStorybookUI({
  enableWebsockets: process.env.EXPO_PUBLIC_STORYBOOK_ENABLED === 'true',
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty-string env var must fall back to the default host; ?? would keep "".
  host: process.env.EXPO_PUBLIC_STORYBOOK_WEBSOCKET_HOST || 'localhost',
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty-string env var must fall back to the default port; ?? would keep "".
  port: Number.parseInt(
    process.env.EXPO_PUBLIC_STORYBOOK_WEBSOCKET_PORT || '7007',
    10,
  ),
  secured: process.env.EXPO_PUBLIC_STORYBOOK_WEBSOCKET_SECURED === 'true',
  onDeviceUI: process.env.EXPO_PUBLIC_STORYBOOK_DISABLE_UI !== 'true',
  shouldPersistSelection: true,
  storage: {
    getItem: (key: string) => asyncStorage.getItem(key),
    setItem: (key: string, value: string) => asyncStorage.setItem(key, value),
  },
});

export default StorybookUIRoot;

export {view} from './.rnstorybook/storybook.requires';
