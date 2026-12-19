import {
  createAnalytics,
  createNoopAnalyticsAdapter,
  createPostHogAdapter as createSharedPostHogAdapter,
  DEFAULT_POSTHOG_HOST,
  sanitizePostHogEventProperties,
  type AnalyticsAdapter,
  type AnalyticsClient,
  type PostHogLogger,
  type PostHogProperties,
} from '@eciperay/client';
import type posthog from 'posthog-js';

type PostHog = typeof posthog;

const POSTHOG_UI_HOST = 'https://us.posthog.com';

/**
 * The PostHog SDK is loaded lazily (#1337): it used to be a static import
 * in this module, which put the whole posthog-js graph in the web entry
 * bundle even though PostHog is consent-gated and does nothing until the
 * user consents. Now the SDK module is fetched with a dynamic import the
 * first time an adapter is created (which the deferred analytics layer
 * only does at consent time), so unconsented users never download it.
 * The load is cached at module level: every adapter and lifecycle call
 * shares the one SDK singleton posthog-js itself exposes.
 */
let loadedPostHog: PostHog | null = null;
let postHogLoad: Promise<PostHog> | null = null;

const loadPostHog = (): Promise<PostHog> => {
  postHogLoad ??= import('posthog-js').then(module => {
    loadedPostHog = module.default;
    return loadedPostHog;
  });
  return postHogLoad;
};

/**
 * Runs `action` once the SDK has loaded, in registration order. Calls
 * made while the chunk is in flight queue behind the load (and behind
 * adapter init, which registers first), so consent-time events are
 * delivered in order instead of being dropped — no event loss for
 * consented users. When no load has ever been started there is nothing
 * to act on: the SDK was never downloaded, by design.
 */
const whenPostHogLoaded = (action: (posthog: PostHog) => void): void => {
  if (loadedPostHog) {
    action(loadedPostHog);
    return;
  }
  if (postHogLoad) {
    void postHogLoad.then(action);
  }
};

type PostHogFlagResult = {value?: boolean | string; payload?: unknown};

const getPostHogFlagResult = (
  posthogClient: PostHog,
  key: string,
): PostHogFlagResult | undefined => {
  return posthogClient.getFeatureFlagResult(key);
};

const initWebPostHog = (
  posthogClient: PostHog,
  apiKey: string,
  apiHost: string,
) => {
  posthogClient.init(apiKey, {
    api_host: apiHost,
    ui_host: POSTHOG_UI_HOST,
    defaults: '2026-01-30',
    capture_pageview: 'history_change',
    capture_pageleave: true,
    persistence: 'localStorage',
    person_profiles: 'identified_only',
    disable_web_experiments: false,
    session_recording: {maskAllInputs: true},
    enable_recording_console_log: true,
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
    },
    logs: {serviceName: 'eciperay-web', environment: import.meta.env.MODE},
    before_send: event => {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- posthog-js can pass null at runtime despite its non-nullable types; the tests pin the null-passthrough behavior
      if (!event) {
        return event;
      }
      event.properties =
        sanitizePostHogEventProperties(event.properties) ?? event.properties;
      return event;
    },
  });
  // A previous disableWebPostHog() in this page session opted the SDK out;
  // init alone does not undo that, so opt back in explicitly.
  posthogClient.opt_in_capturing();
};

const applyDisableWebPostHog = (posthogClient: PostHog) => {
  posthogClient.opt_out_capturing();
  posthogClient.reset();
  posthogClient.opt_out_capturing();
  posthogClient.stopSessionRecording();
};

/**
 * Stops all PostHog collection for the rest of this page session: no event
 * capture, no session recording, and the identified person is reset. Called
 * when analytics consent is declined after PostHog was already enabled. The
 * opt-out brackets the identity reset on both sides, for two different
 * reasons:
 *
 * - Before reset(): reset() flushes buffered session-replay snapshots
 *   (flushBeforeIdentityReset) through capture(), which drops them when
 *   capturing is opted out — so replay recorded under the old consent is
 *   discarded instead of being sent at the moment consent is withdrawn.
 * - After reset(): reset() clears the SDK's stored state, including the opt-out
 *   recorded before it, so the opt-out must be re-applied for it to be the
 *   state that survives.
 *
 * When the SDK has not loaded yet there is nothing to stop; if a load is
 * still in flight (consent was withdrawn while the chunk was downloading),
 * the opt-out is queued behind it — registered before any later re-enable's
 * init, so the final state still matches the latest consent choice.
 */
export const disableWebPostHog = () => {
  // The load only ever starts alongside an adapter creation whose init
  // registered on the same promise first, so by the time this runs the
  // SDK is initialized and the opt-out applies to a live SDK.
  whenPostHogLoaded(applyDisableWebPostHog);
};

/**
 * Restarts session recording after a disable stopped it. Called when analytics
 * is re-enabled in a page session where disableWebPostHog() ran; init + opt-in
 * alone do not reliably resume a stopped recording.
 */
export const resumeWebSessionRecording = () => {
  whenPostHogLoaded(posthogClient => {
    posthogClient.startSessionRecording();
  });
};

const getWebSessionReplayUrl = (posthogClient: PostHog) =>
  posthogClient.get_session_replay_url({
    withTimestamp: true,
    timestampLookBack: 30,
  });

/**
 * A logger that forwards each line once the SDK arrives. Log lines are
 * diagnostics the deferred layer already buffers until enable; forwarding
 * them through the load promise keeps that no-loss property across the
 * lazy chunk instead of dropping lines emitted while it downloads.
 */
const createLazyPostHogLogger = (
  whenReady: (action: (posthog: PostHog) => void) => void,
): PostHogLogger => {
  const forward =
    (level: 'trace' | 'debug' | 'info' | 'warn' | 'error') =>
    (message: string, attributes?: PostHogProperties) => {
      whenReady(posthogClient => {
        posthogClient.logger[level]?.(message, attributes);
      });
    };
  return {
    trace: forward('trace'),
    debug: forward('debug'),
    info: forward('info'),
    warn: forward('warn'),
    error: forward('error'),
  };
};

const createWebPostHogAdapter = (
  ready: Promise<PostHog>,
): AnalyticsAdapter => {
  // Fire-and-forward: each call queues behind the shared load + init, in
  // call order, so nothing a consented user does while the chunk downloads
  // is lost. Synchronous reads (feature flags, session id/replay URL) can
  // only answer once the SDK exists; until then they report the same
  // "not available" values the SDK itself reports before init completes.
  // Once the load + init has landed, calls forward synchronously again
  // (the shape callers had with the static import). The resolver is
  // registered before any queued action, so queued calls still run in
  // order ahead of the first synchronous one.
  let resolvedClient: PostHog | null = null;
  void ready.then(posthogClient => {
    resolvedClient = posthogClient;
  });
  const whenReady = (action: (posthog: PostHog) => void): void => {
    if (resolvedClient) {
      action(resolvedClient);
      return;
    }
    void ready.then(action);
  };
  return createSharedPostHogAdapter({
    capture: (event, properties) => {
      whenReady(posthogClient => {
        posthogClient.capture(event, properties);
      });
    },
    identify: (userId, properties) => {
      whenReady(posthogClient => {
        posthogClient.identify(userId, properties);
      });
    },
    reset: () => {
      whenReady(posthogClient => {
        posthogClient.reset();
      });
    },
    isFeatureEnabled: key => resolvedClient?.isFeatureEnabled(key) ?? false,
    getFeatureFlag: key =>
      resolvedClient
        ? getPostHogFlagResult(resolvedClient, key)?.value
        : undefined,
    getFeatureFlagPayload: key =>
      resolvedClient
        ? getPostHogFlagResult(resolvedClient, key)?.payload
        : undefined,
    onFeatureFlags: callback => {
      let unsubscribe: (() => void) | undefined;
      let cancelled = false;
      whenReady(posthogClient => {
        const registered = posthogClient.onFeatureFlags(callback);
        if (cancelled) {
          registered?.();
          return;
        }
        unsubscribe = registered;
      });
      return () => {
        cancelled = true;
        unsubscribe?.();
      };
    },
    reloadFeatureFlags: () => {
      whenReady(posthogClient => {
        posthogClient.reloadFeatureFlags();
      });
    },
    captureException: (error, properties) => {
      whenReady(posthogClient => {
        posthogClient.captureException(error, properties);
      });
    },
    logger: () => createLazyPostHogLogger(whenReady),
    ensureSessionRecordingForFeedback: async () => {
      const posthogClient = await ready;
      posthogClient.startSessionRecording(true);
    },
    getSessionId: () => resolvedClient?.get_session_id(),
    getSessionReplayUrl: () =>
      resolvedClient ? getWebSessionReplayUrl(resolvedClient) : undefined,
  });
};

export const createPostHogAdapter = (
  apiKey: string,
  apiHost: string,
): AnalyticsAdapter => {
  // Creating the adapter is what starts the SDK download + init; the
  // adapter itself is returned synchronously so callers keep the sync
  // shape they had with the static import.
  const ready = loadPostHog().then(posthogClient => {
    initWebPostHog(posthogClient, apiKey, apiHost);
    return posthogClient;
  });
  return createWebPostHogAdapter(ready);
};

export const createWebAnalytics = (
  apiKey: string,
  apiHost: string,
): AnalyticsClient => {
  if (apiKey.length === 0) {
    return createAnalytics(createNoopAnalyticsAdapter(), 'web');
  }
  return createAnalytics(
    createPostHogAdapter(apiKey, apiHost || DEFAULT_POSTHOG_HOST),
    'web',
  );
};
