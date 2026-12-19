import {describe, expect, test, vi} from 'vitest';

import {
  createPostHogAdapter,
  disableWebPostHog,
  resumeWebSessionRecording,
} from './createWebAnalytics.js';

const {
  posthogInit,
  posthogOptInCapturing,
  posthogOptOutCapturing,
  posthogReset,
  posthogStopSessionRecording,
  posthogStartSessionRecording,
} = vi.hoisted(() => ({
  posthogInit: vi.fn(),
  posthogOptInCapturing: vi.fn(),
  posthogOptOutCapturing: vi.fn(),
  posthogReset: vi.fn(),
  posthogStopSessionRecording: vi.fn(),
  posthogStartSessionRecording: vi.fn(),
}));

vi.mock('posthog-js', () => ({
  default: {
    init: posthogInit,
    opt_in_capturing: posthogOptInCapturing,
    opt_out_capturing: posthogOptOutCapturing,
    reset: posthogReset,
    stopSessionRecording: posthogStopSessionRecording,
    startSessionRecording: posthogStartSessionRecording,
  },
}));

describe('web PostHog lifecycle while the SDK chunk is in flight', () => {
  test('queues disable and resume behind the in-flight load, after init', async () => {
    // This file gets a fresh module registry, so this is the first load:
    // creating the adapter starts the dynamic import, and the lifecycle
    // calls below land in the same tick — while loadedPostHog is still
    // null but the load promise exists. They must queue behind the load
    // (in whenPostHogLoaded's in-flight branch) instead of being dropped
    // or triggering anything synchronously. The same scenario in
    // createWebAnalytics.test.ts cannot reach that branch: earlier tests
    // there have already resolved the module-level SDK singleton.
    createPostHogAdapter('phc_test', 'https://us.i.posthog.com');
    disableWebPostHog();
    resumeWebSessionRecording();
    expect(posthogInit).not.toHaveBeenCalled();
    expect(posthogOptOutCapturing).not.toHaveBeenCalled();
    expect(posthogStartSessionRecording).not.toHaveBeenCalled();
    await new Promise<void>(resolve => {
      setTimeout(resolve, 0);
    });
    expect(posthogInit).toHaveBeenCalledTimes(1);
    expect(posthogOptInCapturing).toHaveBeenCalledTimes(1);
    // The disable registered before the resume, so both land after init
    // in registration order: opt-out brackets the reset, then recording
    // restarts.
    expect(posthogOptOutCapturing).toHaveBeenCalledTimes(2);
    expect(posthogReset).toHaveBeenCalledTimes(1);
    expect(posthogStopSessionRecording).toHaveBeenCalledTimes(1);
    expect(posthogStartSessionRecording).toHaveBeenCalledTimes(1);
    expect(posthogInit.mock.invocationCallOrder[0]).toBeLessThan(
      posthogOptOutCapturing.mock.invocationCallOrder[0] ?? Infinity,
    );
    expect(posthogStopSessionRecording.mock.invocationCallOrder[0]).toBeLessThan(
      posthogStartSessionRecording.mock.invocationCallOrder[0] ?? Infinity,
    );
  });
});
