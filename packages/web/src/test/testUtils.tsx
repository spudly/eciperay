import {
  AnalyticsProvider,
  AuthProvider,
  createAnalytics,
  createNoopAnalyticsAdapter,
  FeedbackPreferenceProvider,
  SupabaseClientProvider,
} from '@eciperay/client';
import {I18nProvider} from '@lingui/react';
import {VoiceProvider} from '@spudly/ui/voice/Voice';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  act,
  render,
  type RenderOptions,
  type RenderResult,
} from '@testing-library/react';
import type {ReactElement, ReactNode} from 'react';
import {MemoryRouter, type MemoryRouterProps} from 'react-router-dom';

import {createI18n} from '../i18n/i18n.js';
import type {SupportedLocale} from '@eciperay/client';
import {eciperayVoice} from '@eciperay/client';
import {supabase} from '../lib/supabase.js';

const testAnalytics = createAnalytics(createNoopAnalyticsAdapter(), 'web');

export const makeQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        // Never 0: with gcTime 0 a suspense query's cache entry is
        // collected the moment its component suspends and unmounts,
        // cancelling the in-flight fetch — the remount refetches and
        // suspends again, so the section never wakes (#1229).
        gcTime: 60_000,
        staleTime: Infinity,
        refetchOnWindowFocus: false,
      },
    },
  });

type WrapperOptions = {
  route?: string;
  routerProps?: MemoryRouterProps;
  queryClient?: QueryClient;
  withAuth?: boolean;
  locale?: SupportedLocale;
};

export const createWrapper = ({
  route = '/',
  routerProps,
  queryClient = makeQueryClient(),
  withAuth = true,
  locale = 'en-US',
}: WrapperOptions = {}) => {
  const Wrapper = ({children}: {children: ReactNode}) => {
    const inner = (
      <SupabaseClientProvider client={supabase}>
        {withAuth ? (
          <AuthProvider supabase={supabase}>{children}</AuthProvider>
        ) : (
          children
        )}
      </SupabaseClientProvider>
    );
    return (
      <I18nProvider i18n={createI18n(locale)}>
        <VoiceProvider voice={eciperayVoice}>
          <QueryClientProvider client={queryClient}>
            <AnalyticsProvider analytics={testAnalytics}>
              <FeedbackPreferenceProvider initialEnabled={false}>
                <MemoryRouter
                  initialEntries={[route]}
                  {...routerProps}
                >
                  {inner}
                </MemoryRouter>
              </FeedbackPreferenceProvider>
            </AnalyticsProvider>
          </QueryClientProvider>
        </VoiceProvider>
      </I18nProvider>
    );
  };
  return {Wrapper, queryClient};
};

export const renderWithProviders = async (
  ui: ReactElement,
  options: WrapperOptions & Omit<RenderOptions, 'wrapper'> = {},
): Promise<RenderResult> => {
  const {route, routerProps, queryClient, withAuth, locale, ...renderOptions} =
    options;
  const {Wrapper} = createWrapper({
    route,
    routerProps,
    queryClient,
    withAuth,
    locale,
  });
  let view!: RenderResult;
  await act(async () => {
    view = render(ui, {wrapper: Wrapper, ...renderOptions});
    await Promise.resolve();
  });
  return view;
};

export const settleAsyncUpdates = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};
