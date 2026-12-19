import {describe, expect, test, vi} from 'vitest';

import {
  disableWebPostHog,
  resumeWebSessionRecording,
} from './createWebAnalytics.js';

const {posthogInit, posthogOptOutCapturing, posthogStartSessionRecording} =
  vi.hoisted(() => ({
    posthogInit: vi.fn(),
    posthogOptOutCapturing: vi.fn(),
    posthogStartSessionRecording: vi.fn(),
  }));

vi.mock('posthog-js', () => ({
  default: {
    init: posthogInit,
    opt_out_capturing: posthogOptOutCapturing,
    startSessionRecording: posthogStartSessionRecording,
  },
}));

describe('web PostHog lifecycle before any adapter exists', () => {
  test('disable and resume are no-ops that never trigger the SDK load', async () => {
    // #1337: with no consent there is no adapter and no load — stopping
    // or resuming a recording must not download the SDK to do nothing.
    disableWebPostHog();
    resumeWebSessionRecording();
    await new Promise<void>(resolve => {
      setTimeout(resolve, 0);
    });
    expect(posthogInit).not.toHaveBeenCalled();
    expect(posthogOptOutCapturing).not.toHaveBeenCalled();
    expect(posthogStartSessionRecording).not.toHaveBeenCalled();
  });
});
