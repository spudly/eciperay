import {createNoopAnalyticsAdapter} from '@eciperay/client';
import {describe, expect, test} from 'vitest';

import {createSwitchableAnalyticsAdapter} from './switchableAnalyticsAdapter.js';

describe('createSwitchableAnalyticsAdapter', () => {
  test('delegates calls to the active adapter', () => {
    const capture = vi.fn();
    const identify = vi.fn();
    const reset = vi.fn();
    const ensureSessionRecordingForFeedback = vi.fn();
    const getSessionId = vi.fn();
    const getSessionReplayUrl = vi.fn();
    const {adapter, setAdapter} = createSwitchableAnalyticsAdapter({
      capture,
      identify,
      reset,
      ensureSessionRecordingForFeedback,
      getSessionId,
      getSessionReplayUrl,
    });

    adapter.capture('event', {recipe_id: 'r1'});
    adapter.identify('user-1', {email: 'chef@example.com'});
    adapter.reset();
    void adapter.ensureSessionRecordingForFeedback?.();
    adapter.getSessionId?.();
    adapter.getSessionReplayUrl?.();
    expect(capture).toHaveBeenCalled();
    expect(identify).toHaveBeenCalled();
    expect(reset).toHaveBeenCalled();
    expect(ensureSessionRecordingForFeedback).toHaveBeenCalled();
    expect(getSessionId).toHaveBeenCalled();
    expect(getSessionReplayUrl).toHaveBeenCalled();

    const nextCapture = vi.fn();
    setAdapter(createNoopAnalyticsAdapter());
    adapter.capture('event', {recipe_id: 'r2'});
    expect(nextCapture).not.toHaveBeenCalled();
  });

  test('buffers log lines before activation and replays them in order (#944)', () => {
    const {adapter, activateAdapter} = createSwitchableAnalyticsAdapter();
    adapter.log?.('warn', 'auth.session_restore_failed', {
      failure: 'returned_error',
    });
    adapter.log?.('info', 'second');

    const log = vi.fn();
    activateAdapter({
      capture: vi.fn(),
      identify: vi.fn(),
      reset: vi.fn(),
      log,
    });
    expect(log).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenNthCalledWith(
      1,
      'warn',
      'auth.session_restore_failed',
      {failure: 'returned_error'},
    );
    expect(log).toHaveBeenNthCalledWith(2, 'info', 'second', undefined);

    // After activation, log lines forward directly — no double replay.
    adapter.log?.('error', 'third');
    expect(log).toHaveBeenCalledTimes(3);
    expect(log).toHaveBeenNthCalledWith(3, 'error', 'third', undefined);
  });

  test('drops buffered log lines on a plain setAdapter swap', () => {
    const {adapter, setAdapter, activateAdapter} =
      createSwitchableAnalyticsAdapter();
    adapter.log?.('warn', 'buffered');
    setAdapter(createNoopAnalyticsAdapter());

    const log = vi.fn();
    activateAdapter({
      capture: vi.fn(),
      identify: vi.fn(),
      reset: vi.fn(),
      log,
    });
    expect(log).not.toHaveBeenCalled();
  });

  test('caps the pending log buffer at 50 lines', () => {
    const {adapter, activateAdapter} = createSwitchableAnalyticsAdapter();
    for (let i = 0; i < 60; i += 1) {
      adapter.log?.('info', `line-${i}`);
    }
    const log = vi.fn();
    activateAdapter({
      capture: vi.fn(),
      identify: vi.fn(),
      reset: vi.fn(),
      log,
    });
    expect(log).toHaveBeenCalledTimes(50);
    expect(log).toHaveBeenNthCalledWith(1, 'info', 'line-10', undefined);
    expect(log).toHaveBeenNthCalledWith(50, 'info', 'line-59', undefined);
  });
});
