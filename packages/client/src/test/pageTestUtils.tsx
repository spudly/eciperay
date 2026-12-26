import {setupI18n} from '@lingui/core';
import {I18nProvider} from '@lingui/react';
import {VoiceProvider} from '@spudly/ui/voice/Voice';
import {act, render, type RenderResult} from '@testing-library/react';
import type {FC, ReactElement, ReactNode} from 'react';
import {TamaguiProvider} from 'tamagui';

import {eciperayTamaguiConfig} from '../tamaguiConfig.js';
import {eciperayVoice} from '../voice.js';

/**
 * Test harness for the migrated host pages (#1033): the rendering
 * providers the DS pages need — an en-US Lingui provider (message
 * defaults render), the host voice object, and the hosts' single
 * Tamagui config — mirroring the web package's renderWithProviders
 * minus the web-only providers (router, auth, analytics,
 * react-query) the presentational pages do not consume.
 */
type WrapperProps = {children: ReactNode};

export const renderWithProviders = async (
  ui: ReactElement,
): Promise<RenderResult> => {
  const i18n = setupI18n({locale: 'en-US', messages: {'en-US': {}}});
  const Wrapper: FC<WrapperProps> = ({children}) => (
    <I18nProvider i18n={i18n}>
      <VoiceProvider voice={eciperayVoice}>
        <TamaguiProvider config={eciperayTamaguiConfig} defaultTheme="light">
          {children}
        </TamaguiProvider>
      </VoiceProvider>
    </I18nProvider>
  );
  let view!: RenderResult;
  await act(async () => {
    view = render(ui, {wrapper: Wrapper});
    await Promise.resolve();
  });
  return view;
};
