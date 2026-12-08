import {
  createAnalytics,
  createNoopAnalyticsAdapter,
  DEFAULT_POSTHOG_HOST,
  type AnalyticsClient,
} from '@eciperay/client';

import {
  createPostHogAdapter,
  disableWebPostHog,
  resumeWebSessionRecording,
} from './createWebAnalytics.js';
import {createSwitchableAnalyticsAdapter} from './switchableAnalyticsAdapter.js';


export const createDeferredWebAnalytics = (
  apiKey: string,
  apiHost: string,
): {
  analytics: AnalyticsClient;
  enablePostHog: () => void;
  disablePostHog: () => void;
} => {
  if (apiKey.length === 0) {
    return {
      analytics: createAnalytics(createNoopAnalyticsAdapter(), 'web'),
      enablePostHog: () => {
        void 0;
      },
      disablePostHog: () => {
        void 0;
      },
    };
  }

  const {adapter, setAdapter, activateAdapter} =
    createSwitchableAnalyticsAdapter();
  let enabled = false;
  let disabledOnce = false;
  const enablePostHog = () => {
    if (enabled) {
      return;
    }
    enabled = true;
    const postHogAdapter = createPostHogAdapter(
      apiKey,
      apiHost || DEFAULT_POSTHOG_HOST,
    );
    // Activation replays any log lines buffered before PostHog was
    // enabled (#944 — startup diagnostics such as the auth
    // session-restore failure line fire before consent enables the SDK
    // and were silently dropped by the noop adapter).
    activateAdapter(postHogAdapter);
    // One client-originated log line per enable, so the Logs pipeline
    // is continuously verifiable: if this line stops arriving in
    // PostHog Logs, client logging is broken again (#944).
    postHogAdapter.log?.('info', 'client.posthog_logs_ready', {
      platform: 'web',
    });
    if (disabledOnce) {
      // A previous disable stopped session recording; init + opt-in alone
      // do not reliably resume it, so restart it explicitly.
      disabledOnce = false;
      resumeWebSessionRecording();
    }
  };
  const disablePostHog = () => {
    if (!enabled) {
      return;
    }
    enabled = false;
    disabledOnce = true;
    // Swap back to the noop adapter first so no analytics call in flight can
    // reach PostHog, then opt the SDK itself out (capture + session
    // recording) and reset its identified state.
    setAdapter(createNoopAnalyticsAdapter());
    disableWebPostHog();
  };

  return {
    analytics: createAnalytics(adapter, 'web'),
    enablePostHog,
    disablePostHog,
  };
};
