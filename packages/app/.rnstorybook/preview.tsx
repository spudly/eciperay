import {eciperayTamaguiConfig} from '@eciperay/client/tamaguiConfig';
import {eciperayVoice} from '@eciperay/client/voice';
import {I18nProvider} from '@lingui/react';
import {VoiceProvider} from '@spudly/ui/voice/Voice';
import type {Preview} from '@storybook/react-native';
import {TamaguiProvider, YStack} from 'tamagui';

import {createI18n} from '../src/i18n/i18n';

// On-device mirror of the web preview (packages/web/.storybook):
// the same provider stack the native app mounts in App.tsx
// (i18n → voice → Tamagui), minus the app-only providers (navigation,
// auth, analytics, react-query). The Tamagui config is the hosts'
// single config from @eciperay/client (#673).
//
// The config and voice are imported through the @eciperay/client
// subpath exports, NOT the package barrel (#1321): the barrel pulls
// every page, fixture, and the Supabase client graph into the bundle
// graph that must execute before Storybook's websocket channel is
// created, and Chromatic gives the app 15 seconds to connect — the
// barrel graph was the boot cost that timed both RouteErrorPage
// stories out. The subpaths load only the leaf modules the preview
// actually uses.
const i18n = createI18n('en-US');

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Theme (Warm Harvest light/dark)',
      defaultValue: 'light',
    },
  },
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme === 'dark' ? 'dark' : 'light';
      return (
        <I18nProvider i18n={i18n}>
          <VoiceProvider voice={eciperayVoice}>
            <TamaguiProvider
              key={theme}
              config={eciperayTamaguiConfig}
              defaultTheme={theme}
            >
              <YStack
                flex={1}
                backgroundColor="$background"
              >
                <Story />
              </YStack>
            </TamaguiProvider>
          </VoiceProvider>
        </I18nProvider>
      );
    },
  ],
};

export default preview;
