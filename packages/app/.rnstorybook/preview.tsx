import {eciperayTamaguiConfig, eciperayVoice} from '@eciperay/client';
import {I18nProvider} from '@lingui/react';
import {VoiceProvider} from '@spudly/ui';
import type {Preview} from '@storybook/react-native';
import {TamaguiProvider, YStack} from 'tamagui';

import {createI18n} from '../src/i18n/i18n';

// On-device mirror of the web preview (packages/web/.storybook):
// the same provider stack the native app mounts in App.tsx
// (i18n → voice → Tamagui), minus the app-only providers (navigation,
// auth, analytics, react-query). The Tamagui config is the hosts'
// single config from @eciperay/client (#673).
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
