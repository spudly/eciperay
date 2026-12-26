import {eciperayTamaguiConfig, eciperayVoice} from '@eciperay/client';
import {I18nProvider} from '@lingui/react';
import {VoiceProvider} from '@spudly/ui/voice/Voice';
import type {Preview} from '@storybook/react-vite';
import {TamaguiProvider} from 'tamagui';

import {createI18n} from '../src/i18n/i18n.js';

import '../src/index.css';

// The same provider stack the web app mounts in src/main.tsx
// (i18n → voice → Tamagui), minus the app-only providers (router,
// auth, analytics, react-query): stories render pages and hosts with
// fixture props, so they need the rendering providers only. The
// Tamagui config is the hosts' single config from @eciperay/client
// (#673) — never a Storybook-created one.
const i18n = createI18n('en-US');

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Theme (Warm Harvest light/dark)',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: [
          {value: 'light', title: 'Warm Harvest · Light'},
          {value: 'dark', title: 'Warm Harvest · Dark'},
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {theme: 'light'},
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme === 'dark' ? 'dark' : 'light';
      return (
        <I18nProvider i18n={i18n}>
          <VoiceProvider voice={eciperayVoice}>
            <TamaguiProvider
              // Remount on switch so Tamagui re-reads defaultTheme.
              key={theme}
              config={eciperayTamaguiConfig}
              defaultTheme={theme}
            >
              <Story />
            </TamaguiProvider>
          </VoiceProvider>
        </I18nProvider>
      );
    },
  ],
};

export default preview;
