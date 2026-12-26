/* eslint-disable no-page-styling/no-page-styling -- this file IS the
   provider bootstrap: it owns the Tamagui provider/theme setup the
   ban exists to keep out of pages, so the exception lives here as a
   per-file disable (PR #1221 review) instead of a file-pattern
   carve-out in eslint.config.ts. */
import {
  AnalyticsErrorBoundaryProvider,
  AnalyticsProvider,
  AuthProvider,
  eciperayTamaguiConfig,
  eciperayVoice,
  FeedbackPreferenceProvider,
  type AnalyticsClient,
  type FeedbackShortcutStorage,
} from '@eciperay/client';
import type {I18n} from '@lingui/core';
import {I18nProvider} from '@lingui/react';
import {VoiceProvider} from '@spudly/ui/voice/Voice';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import {QueryClientProvider, type QueryClient} from '@tanstack/react-query';
import type {ReactNode} from 'react';
import {TamaguiProvider} from 'tamagui';

type AppProvidersProps = {
  /** Analytics client for the tree (web singleton on the client). */
  analytics: AnalyticsClient;
  /** Content rendered inside the full provider stack. */
  children: ReactNode;
  /** Optional persistent storage for the feedback shortcut preference. */
  feedbackStorage?: FeedbackShortcutStorage;
  /** Lingui i18n instance for the tree. */
  i18n: I18n;
  /**
   * The session resolved before first render, when the host knows
   * it (#984: the server resolves it from the request cookie; the
   * client entry rehydrates it from the rendered document). Passed
   * through to AuthProvider; omitted on a plain client load, where
   * the provider settles from the Supabase subscription as before.
   */
  initialSession?: Session | null;
  /** Called with the new session when the user becomes authenticated. */
  onAuthenticated?: (session: Session) => Promise<void>;
  /** Called when the user signs out. */
  onSignedOut?: () => Promise<void> | void;
  /** React Query client for the tree. */
  queryClient: QueryClient;
  /** Supabase client whose auth session the tree tracks. */
  supabase: SupabaseClient;
};

/**
 * The web app's provider stack, extracted from the client entry
 * (main.tsx) for #984 tranche T1 so the same tree can render on the
 * server: every environment-specific value (i18n instance, query
 * client, analytics, Supabase client, feedback storage, auth
 * callbacks) arrives as a prop, and this module touches no browser
 * globals, so a server entry can compose the identical tree with
 * server-side instances. The nesting order is the one main.tsx has
 * always rendered — extracting it changes no behavior.
 */
export const AppProviders = ({
  analytics,
  children,
  feedbackStorage,
  i18n,
  initialSession,
  onAuthenticated,
  onSignedOut,
  queryClient,
  supabase,
}: AppProvidersProps) => (
  <I18nProvider i18n={i18n}>
    <VoiceProvider voice={eciperayVoice}>
      <TamaguiProvider
        config={eciperayTamaguiConfig}
        defaultTheme="light"
      >
        <QueryClientProvider client={queryClient}>
          <AnalyticsProvider analytics={analytics}>
            <AuthProvider
              supabase={supabase}
              initialSession={initialSession}
              onAuthenticated={onAuthenticated}
              onSignedOut={onSignedOut}
            >
              <AnalyticsErrorBoundaryProvider>
                <FeedbackPreferenceProvider storage={feedbackStorage}>
                  {children}
                </FeedbackPreferenceProvider>
              </AnalyticsErrorBoundaryProvider>
            </AuthProvider>
          </AnalyticsProvider>
        </QueryClientProvider>
      </TamaguiProvider>
    </VoiceProvider>
  </I18nProvider>
);
