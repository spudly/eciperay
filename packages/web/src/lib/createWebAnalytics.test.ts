import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
  createPostHogAdapter,
  createWebAnalytics,
  disableWebPostHog,
} from './createWebAnalytics.js';

const {
  posthogInit,
  posthogCapture,
  posthogIdentify,
  posthogReset,
  posthogIsFeatureEnabled,
  posthogGetFeatureFlagResult,
  posthogReloadFeatureFlags,
  posthogCaptureException,
  posthogLoggerInfo,
  posthogLoggerWarn,
  posthogLoggerError,
  posthogLoggerDebug,
  posthogLoggerTrace,
  posthogOnFeatureFlags,
  posthogStartSessionRecording,
  posthogOptInCapturing,
  posthogOptOutCapturing,
  posthogStopSessionRecording,
  posthogGetSessionId,
  posthogGetSessionReplayUrl,
} = vi.hoisted(() => ({
  posthogInit: vi.fn(),
  posthogCapture: vi.fn(),
  posthogIdentify: vi.fn(),
  posthogReset: vi.fn(),
  posthogIsFeatureEnabled: vi.fn(),
  posthogGetFeatureFlagResult: vi.fn(() => ({
    value: 'variant-a',
    payload: {color: 'blue'},
  })),
  posthogReloadFeatureFlags: vi.fn(),
  posthogCaptureException: vi.fn(),
  posthogLoggerInfo: vi.fn(),
  posthogLoggerWarn: vi.fn(),
  posthogLoggerError: vi.fn(),
  posthogLoggerDebug: vi.fn(),
  posthogLoggerTrace: vi.fn(),
  posthogOnFeatureFlags: vi.fn(() => vi.fn()),
  posthogStartSessionRecording: vi.fn(),
  posthogOptInCapturing: vi.fn(),
  posthogOptOutCapturing: vi.fn(),
  posthogStopSessionRecording: vi.fn(),
  posthogGetSessionId: vi.fn(() => 'session-web-1'),
  posthogGetSessionReplayUrl: vi.fn(() => 'https://posthog.example/replay'),
}));

vi.mock('posthog-js', () => ({
  default: {
    init: posthogInit,
    capture: posthogCapture,
    identify: posthogIdentify,
    reset: posthogReset,
    isFeatureEnabled: posthogIsFeatureEnabled,
    getFeatureFlagResult: posthogGetFeatureFlagResult,
    onFeatureFlags: posthogOnFeatureFlags,
    reloadFeatureFlags: posthogReloadFeatureFlags,
    captureException: posthogCaptureException,
    startSessionRecording: posthogStartSessionRecording,
    opt_in_capturing: posthogOptInCapturing,
    opt_out_capturing: posthogOptOutCapturing,
    stopSessionRecording: posthogStopSessionRecording,
    get_session_id: posthogGetSessionId,
    get_session_replay_url: posthogGetSessionReplayUrl,
    logger: {
      info: posthogLoggerInfo,
      warn: posthogLoggerWarn,
      error: posthogLoggerError,
      debug: posthogLoggerDebug,
      trace: posthogLoggerTrace,
    },
  },
}));

const flushPostHogLoad = async () => {
  // The SDK now loads through a dynamic import (#1337); a macrotask turn
  // lets the mocked module resolve and the queued adapter calls land.
  await new Promise<void>(resolve => {
    setTimeout(resolve, 0);
  });
};

describe('createWebAnalytics', () => {
  beforeEach(() => {
    posthogInit.mockClear();
    posthogCapture.mockClear();
    posthogIdentify.mockClear();
    posthogReset.mockClear();
    posthogIsFeatureEnabled.mockClear();
    posthogGetFeatureFlagResult.mockClear();
    posthogCaptureException.mockClear();
    posthogLoggerInfo.mockClear();
    posthogOnFeatureFlags.mockClear();
    posthogOptOutCapturing.mockClear();
    posthogStopSessionRecording.mockClear();
  });

  test('returns a noop client when PostHog key is unset', () => {
    const client = createWebAnalytics('', '');
    expect(client.platform).toBe('web');
    client.track('recipe_deleted', {recipe_id: 'recipe-1'});
    expect(posthogInit).not.toHaveBeenCalled();
    expect(posthogCapture).not.toHaveBeenCalled();
  });

  test('initializes PostHog with replay, flags, errors, and logs', async () => {
    const client = createWebAnalytics('phc_test', 'https://us.i.posthog.com');
    client.track('recipe_deleted', {recipe_id: 'recipe-1'});
    await flushPostHogLoad();
    expect(posthogInit).toHaveBeenCalledWith(
      'phc_test',
      expect.objectContaining({
        api_host: 'https://us.i.posthog.com',
        ui_host: 'https://us.posthog.com',
        capture_pageview: 'history_change',
        disable_web_experiments: false,
        capture_exceptions: expect.objectContaining({
          capture_unhandled_errors: true,
        }),
        logs: expect.objectContaining({serviceName: 'eciperay-web'}),
        session_recording: expect.objectContaining({maskAllInputs: true}),
      }),
    );
    expect(posthogCapture).toHaveBeenCalledWith('recipe_deleted', {
      recipe_id: 'recipe-1',
      platform: 'web',
    });
    client.identifyUser('user-1', {email: 'chef@example.com'});
    expect(posthogIdentify).toHaveBeenCalledWith('user-1', {
      email: 'chef@example.com',
    });
    client.reset();
    expect(posthogReset).toHaveBeenCalled();
    client.isFeatureEnabled('flag-a');
    expect(posthogIsFeatureEnabled).toHaveBeenCalledWith('flag-a');
    client.getFeatureFlag('flag-a');
    expect(posthogGetFeatureFlagResult).toHaveBeenCalledWith('flag-a');
    client.getFeatureFlagPayload('flag-a');
    expect(posthogGetFeatureFlagResult).toHaveBeenCalledWith('flag-a');
    client.reloadFeatureFlags();
    expect(posthogReloadFeatureFlags).toHaveBeenCalled();
    client.captureException(new Error('boom'));
    expect(posthogCaptureException).toHaveBeenCalled();
    client.log('info', 'loaded');
    expect(posthogLoggerInfo).toHaveBeenCalledWith('loaded', undefined);
    client.log('warn', 'slow');
    expect(posthogLoggerWarn).toHaveBeenCalledWith('slow', undefined);
    client.log('error', 'failed');
    expect(posthogLoggerError).toHaveBeenCalledWith('failed', undefined);
    client.log('debug', 'debugging');
    expect(posthogLoggerDebug).toHaveBeenCalledWith('debugging', undefined);
    client.log('trace', 'tracing');
    expect(posthogLoggerTrace).toHaveBeenCalledWith('tracing', undefined);
    client.onFeatureFlags(() => {});
    expect(posthogOnFeatureFlags).toHaveBeenCalled();
    await client.submitUserFeedback({
      message: 'The recipe list never loads for me.',
      is_bug: true,
      route: '/recipes',
    });
    expect(posthogStartSessionRecording).toHaveBeenCalledWith(true);
    expect(posthogCapture).toHaveBeenCalledWith(
      'user_feedback',
      expect.objectContaining({
        message: 'The recipe list never loads for me.',
        is_bug: true,
        route: '/recipes',
        platform: 'web',
        session_id: 'session-web-1',
        replay_url: 'https://posthog.example/replay',
      }),
    );
  });

  test('delivers events captured while the SDK chunk is still loading', async () => {
    const client = createWebAnalytics('phc_test', 'https://us.i.posthog.com');
    // Fired synchronously after adapter creation — before the dynamic
    // import can have resolved — and must still arrive, after init.
    client.track('recipe_deleted', {recipe_id: 'recipe-early'});
    client.identifyUser('user-early', {email: 'chef@example.com'});
    await flushPostHogLoad();
    expect(posthogInit).toHaveBeenCalledTimes(1);
    expect(posthogCapture).toHaveBeenCalledWith('recipe_deleted', {
      recipe_id: 'recipe-early',
      platform: 'web',
    });
    expect(posthogIdentify).toHaveBeenCalledWith('user-early', {
      email: 'chef@example.com',
    });
    expect(posthogInit.mock.invocationCallOrder[0]).toBeLessThan(
      posthogCapture.mock.invocationCallOrder[0] ?? Infinity,
    );
  });

  test('answers sync reads as unavailable until the SDK loads, then forwards them', async () => {
    const adapter = createPostHogAdapter(
      'phc_test',
      'https://us.i.posthog.com',
    );
    // The dynamic import has not resolved yet in this tick.
    expect(adapter.isFeatureEnabled?.('flag-a')).toBe(false);
    expect(adapter.getFeatureFlag?.('flag-a')).toBeUndefined();
    expect(adapter.getFeatureFlagPayload?.('flag-a')).toBeUndefined();
    expect(adapter.getSessionId?.()).toBeUndefined();
    expect(adapter.getSessionReplayUrl?.()).toBeUndefined();
    adapter.log?.('info', 'queued while loading');
    const unsubscribe = adapter.onFeatureFlags?.(() => {});
    // Cancelling before the SDK arrives unregisters on arrival instead
    // of leaving a live subscription behind.
    unsubscribe?.();
    await flushPostHogLoad();
    expect(posthogLoggerInfo).toHaveBeenCalledWith(
      'queued while loading',
      undefined,
    );
    expect(adapter.getSessionId?.()).toBe('session-web-1');
    expect(adapter.getSessionReplayUrl?.()).toBe(
      'https://posthog.example/replay',
    );
    // The mocked SDK registration returns an unsubscribe function; the
    // pre-load cancellation must have invoked it on arrival.
    const registeredUnsubscribe = posthogOnFeatureFlags.mock.results.at(-1)
      ?.value as (() => void) | undefined;
    expect(registeredUnsubscribe).toHaveBeenCalled();
  });

  test('tolerates an SDK onFeatureFlags that returns no unsubscribe', async () => {
    posthogOnFeatureFlags.mockImplementationOnce(
      () => undefined as unknown as ReturnType<typeof posthogOnFeatureFlags>,
    );
    const adapter = createPostHogAdapter(
      'phc_test',
      'https://us.i.posthog.com',
    );
    const unsubscribe = adapter.onFeatureFlags?.(() => {});
    await flushPostHogLoad();
    expect(() => unsubscribe?.()).not.toThrow();
  });

  test('applies a disable requested while the SDK chunk is in flight', async () => {
    createPostHogAdapter('phc_test', 'https://us.i.posthog.com');
    disableWebPostHog();
    await flushPostHogLoad();
    // Init registered on the load promise before the disable, so the
    // opt-out lands after init, on a live SDK.
    expect(posthogInit).toHaveBeenCalled();
    expect(posthogOptOutCapturing).toHaveBeenCalledTimes(2);
    expect(posthogReset).toHaveBeenCalledTimes(1);
    expect(posthogStopSessionRecording).toHaveBeenCalledTimes(1);
  });

  test('uses the default PostHog host when host is empty', async () => {
    const client = createWebAnalytics('phc_test', '');
    client.track('recipe_deleted', {recipe_id: 'recipe-1'});
    await flushPostHogLoad();
    expect(posthogInit).toHaveBeenCalledWith(
      'phc_test',
      expect.objectContaining({
        api_host: 'https://us.i.posthog.com',
        ui_host: 'https://us.posthog.com',
      }),
    );
  });

  test('scrubs sensitive properties in before_send', async () => {
    createWebAnalytics('phc_test', 'https://us.i.posthog.com');
    await flushPostHogLoad();
    const {before_send} = posthogInit.mock.calls[0]![1] as {
      before_send: (
        event: {properties?: Record<string, unknown>} | null,
      ) => {properties?: Record<string, unknown>} | null;
    };
    const sanitized = before_send({
      properties: {password: 'secret', route: '/home'},
    });
    expect(sanitized?.properties).toEqual({
      password: '[redacted]',
      route: '/home',
    });
    expect(
      before_send({
        properties: {token: 'phc_project_key', $lib: 'web', password: 'secret'},
      })?.properties,
    ).toEqual({token: 'phc_project_key', $lib: 'web', password: '[redacted]'});
    expect(before_send(null)).toBeNull();
    const eventWithoutProperties = {};
    expect(before_send(eventWithoutProperties)).toBe(eventWithoutProperties);
  });
});
