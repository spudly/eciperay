import {
  createNoopAnalyticsAdapter,
  type AnalyticsAdapter,
  type LogLevel,
} from '@eciperay/client';

/** Upper bound on log lines held while no live adapter is active. */
const MAX_PENDING_LOGS = 50;

type PendingLog = {
  level: LogLevel;
  message: string;
  attributes?: Record<string, unknown>;
};

/* eslint-disable max-lines-per-function -- switchable adapter delegates every analytics method */
export const createSwitchableAnalyticsAdapter = (
  initialAdapter: AnalyticsAdapter = createNoopAnalyticsAdapter(),
) => {
  let activeAdapter = initialAdapter;
  // Log lines are diagnostics (#944): unlike captures, they must not be
  // silently dropped just because they were emitted before the real
  // adapter was activated (the auth session-restore failure line fires
  // during startup, before consent enables PostHog). Until activation,
  // log calls are buffered; activation replays them into the real
  // adapter in order. A plain setAdapter swap (the disable path) drops
  // the buffer instead — consent withdrawn means nothing is sent later
  // either.
  let logLive = false;
  let pendingLogs: PendingLog[] = [];
  const adapter: AnalyticsAdapter = {
    capture: (event, properties) => {
      activeAdapter.capture(event, properties);
    },
    identify: (userId, properties) => {
      activeAdapter.identify(userId, properties);
    },
    reset: () => {
      activeAdapter.reset();
    },
    isFeatureEnabled: key => activeAdapter.isFeatureEnabled?.(key),
    getFeatureFlag: key => activeAdapter.getFeatureFlag?.(key),
    getFeatureFlagPayload: key => activeAdapter.getFeatureFlagPayload?.(key),
    onFeatureFlags: callback => activeAdapter.onFeatureFlags?.(callback),
    reloadFeatureFlags: () => {
      activeAdapter.reloadFeatureFlags?.();
    },
    captureException: (error, properties) => {
      activeAdapter.captureException?.(error, properties);
    },
    log: (level, message, attributes) => {
      if (logLive) {
        activeAdapter.log?.(level, message, attributes);
        return;
      }
      pendingLogs.push({level, message, attributes});
      if (pendingLogs.length > MAX_PENDING_LOGS) {
        pendingLogs = pendingLogs.slice(-MAX_PENDING_LOGS);
      }
    },
    ensureSessionRecordingForFeedback: () =>
      activeAdapter.ensureSessionRecordingForFeedback?.(),
    getSessionId: () => activeAdapter.getSessionId?.(),
    getSessionReplayUrl: () => activeAdapter.getSessionReplayUrl?.(),
  };

  return {
    adapter,
    setAdapter: (nextAdapter: AnalyticsAdapter) => {
      activeAdapter = nextAdapter;
      logLive = false;
      pendingLogs = [];
    },
    activateAdapter: (nextAdapter: AnalyticsAdapter) => {
      activeAdapter = nextAdapter;
      logLive = true;
      const replay = pendingLogs;
      pendingLogs = [];
      for (const pending of replay) {
        nextAdapter.log?.(pending.level, pending.message, pending.attributes);
      }
    },
  };
};
