import AsyncStorage from '@react-native-async-storage/async-storage';
import PostHog from 'posthog-react-native';

import {
  appAnalyticsPlatform,
  createAppAnalytics,
  resolveAppAnalyticsPlatform,
} from './createAppAnalytics';

const MockPostHog = PostHog as jest.MockedClass<typeof PostHog>;

let mockNativeApplicationVersion: string | null = '1.34.4';
let mockNativeBuildVersion: string | null = '123';

jest.mock('expo-application', () => ({
  get nativeApplicationVersion() {
    return mockNativeApplicationVersion;
  },
  get nativeBuildVersion() {
    return mockNativeBuildVersion;
  },
}));

describe('createAppAnalytics', () => {
  beforeEach(() => {
    MockPostHog.mockClear();
    mockNativeApplicationVersion = '1.34.4';
    mockNativeBuildVersion = '123';
  });

  test('returns a noop client when PostHog key is unset', () => {
    const client = createAppAnalytics('', '', 'android');
    expect(client.platform).toBe('android');
    client.track('recipe_deleted', {recipe_id: 'recipe-1'});
    expect(MockPostHog).not.toHaveBeenCalled();
  });

  test('captures events when PostHog key is configured', async () => {
    const capture = jest.fn();
    const identify = jest.fn();
    const reset = jest.fn();
    const isFeatureEnabled = jest.fn();
    const getFeatureFlag = jest.fn();
    const getFeatureFlagResult = jest.fn(() => ({payload: undefined}));
    const reloadFeatureFlags = jest.fn();
    const captureException = jest.fn();
    const logger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      debug: jest.fn(),
      trace: jest.fn(),
    };
    const startSessionRecording = jest.fn().mockImplementation(async () => {});
    const getSessionId = jest.fn().mockReturnValue('session-app-1');
    MockPostHog.mockImplementation(
      () =>
        ({
          capture,
          identify,
          reset,
          isFeatureEnabled,
          getFeatureFlag,
          getFeatureFlagResult,
          onFeatureFlags: jest.fn(() => jest.fn()),
          reloadFeatureFlags,
          captureException,
          logger,
          startSessionRecording,
          getSessionId,
        }) as unknown as PostHog,
    );
    const client = createAppAnalytics(
      'phc_test',
      'https://us.i.posthog.com',
      'ios',
    );
    expect(MockPostHog).toHaveBeenCalledWith('phc_test', {
      host: 'https://us.i.posthog.com',
      customStorage: AsyncStorage,
      enableSessionReplay: true,
      errorTracking: {
        autocapture: {
          uncaughtExceptions: true,
          unhandledRejections: true,
          nativeCrashes: true,
        },
      },
      logs: expect.objectContaining({
        serviceName: 'eciperay-app',
        resourceAttributes: {platform: 'ios'},
      }),
    });
    client.track('recipe_deleted', {recipe_id: 'recipe-1'});
    expect(capture).toHaveBeenCalledWith('recipe_deleted', {
      recipe_id: 'recipe-1',
      platform: 'ios',
    });
    client.identifyUser('user-1');
    expect(identify).toHaveBeenCalledWith('user-1', undefined);
    client.reset();
    expect(reset).toHaveBeenCalled();
    client.isFeatureEnabled('flag-a');
    expect(isFeatureEnabled).toHaveBeenCalledWith('flag-a');
    client.getFeatureFlag('flag-a');
    expect(getFeatureFlag).toHaveBeenCalledWith('flag-a');
    client.getFeatureFlagPayload('flag-a');
    expect(getFeatureFlagResult).toHaveBeenCalledWith('flag-a');
    client.reloadFeatureFlags();
    expect(reloadFeatureFlags).toHaveBeenCalled();
    client.onFeatureFlags(() => {});
    client.captureException(new Error('boom'));
    expect(captureException).toHaveBeenCalled();
    client.log('info', 'ready');
    expect(logger.info).toHaveBeenCalledWith('ready', {
      app_version: '1.34.4',
      app_build: '123',
    });
    client.log('warn', 'slow');
    expect(logger.warn).toHaveBeenCalledWith('slow', {
      app_version: '1.34.4',
      app_build: '123',
    });
    client.log('error', 'failed');
    expect(logger.error).toHaveBeenCalledWith('failed', {
      app_version: '1.34.4',
      app_build: '123',
    });
    client.log('debug', 'debugging');
    expect(logger.debug).toHaveBeenCalledWith('debugging', {
      app_version: '1.34.4',
      app_build: '123',
    });
    client.log('trace', 'tracing');
    expect(logger.trace).toHaveBeenCalledWith('tracing', {
      app_version: '1.34.4',
      app_build: '123',
    });
    await client.submitUserFeedback({
      message: 'Import screen hangs on my phone.',
      is_bug: true,
      route: 'ImportUrl',
    });
    expect(startSessionRecording).toHaveBeenCalledWith(true);
    expect(capture).toHaveBeenCalledWith(
      'user_feedback',
      expect.objectContaining({
        message: 'Import screen hangs on my phone.',
        is_bug: true,
        route: 'ImportUrl',
        platform: 'ios',
        session_id: 'session-app-1',
      }),
    );
  });

  test('reads feature flag payloads from getFeatureFlagResult when available', () => {
    const getFeatureFlagResult = jest.fn(() => ({payload: {color: 'blue'}}));
    MockPostHog.mockImplementation(
      () =>
        ({
          capture: jest.fn(),
          identify: jest.fn(),
          reset: jest.fn(),
          getFeatureFlagResult,
          onFeatureFlags: jest.fn(() => jest.fn()),
          logger: {info: jest.fn()},
        }) as unknown as PostHog,
    );
    const client = createAppAnalytics(
      'phc_test',
      'https://us.i.posthog.com',
      'android',
    );
    expect(client.getFeatureFlagPayload('flag-a')).toEqual({color: 'blue'});
    expect(getFeatureFlagResult).toHaveBeenCalledWith('flag-a');
  });

  test('uses the default PostHog host when host is empty', () => {
    const capture = jest.fn();
    MockPostHog.mockImplementation(
      () =>
        ({
          capture,
          identify: jest.fn(),
          reset: jest.fn(),
          onFeatureFlags: jest.fn(() => jest.fn()),
          logger: {info: jest.fn()},
        }) as unknown as PostHog,
    );
    const client = createAppAnalytics('phc_test', '', 'android');
    client.track('recipe_deleted', {recipe_id: 'recipe-1'});
    expect(MockPostHog).toHaveBeenCalledWith('phc_test', {
      host: 'https://us.i.posthog.com',
      customStorage: AsyncStorage,
      enableSessionReplay: true,
      errorTracking: {
        autocapture: {
          uncaughtExceptions: true,
          unhandledRejections: true,
          nativeCrashes: true,
        },
      },
      logs: expect.objectContaining({serviceName: 'eciperay-app'}),
    });
  });

  test('uses production log environment when not in dev', () => {
    const previousDev = (globalThis as {__DEV__?: boolean}).__DEV__;
    (globalThis as {__DEV__?: boolean}).__DEV__ = false;
    MockPostHog.mockImplementation(
      () =>
        ({
          capture: jest.fn(),
          identify: jest.fn(),
          reset: jest.fn(),
          onFeatureFlags: jest.fn(() => jest.fn()),
          logger: {info: jest.fn()},
        }) as unknown as PostHog,
    );
    createAppAnalytics('phc_test', 'https://us.i.posthog.com', 'android');
    expect(MockPostHog).toHaveBeenCalledWith(
      'phc_test',
      expect.objectContaining({
        customStorage: AsyncStorage,
        logs: expect.objectContaining({environment: 'production'}),
      }),
    );
    (globalThis as {__DEV__?: boolean}).__DEV__ = previousDev;
  });

  test('registers app version and build as super properties and carries them in context', () => {
    const register = jest.fn();
    const captureException = jest.fn();
    const logger = {info: jest.fn(), warn: jest.fn(), error: jest.fn()};
    MockPostHog.mockImplementation(
      () =>
        ({
          capture: jest.fn(),
          identify: jest.fn(),
          reset: jest.fn(),
          onFeatureFlags: jest.fn(() => jest.fn()),
          register,
          captureException,
          logger,
        }) as unknown as PostHog,
    );
    const client = createAppAnalytics(
      'phc_test',
      'https://us.i.posthog.com',
      'ios',
    );
    expect(register).toHaveBeenCalledWith({
      app_version: '1.34.4',
      app_build: '123',
    });
    // PostHog clears super properties on reset; the adapter re-registers
    // the app metadata so autocaptured events keep carrying it.
    client.reset();
    expect(register).toHaveBeenCalledTimes(2);
    expect(register).toHaveBeenLastCalledWith({
      app_version: '1.34.4',
      app_build: '123',
    });
    client.captureException(new Error('boom'));
    expect(captureException).toHaveBeenCalledWith(expect.any(Error), {
      app_version: '1.34.4',
      app_build: '123',
    });
    client.log('info', 'ready');
    expect(logger.info).toHaveBeenCalledWith('ready', {
      app_version: '1.34.4',
      app_build: '123',
    });
  });

  test('omits super properties and context when version and build are null', () => {
    mockNativeApplicationVersion = null;
    mockNativeBuildVersion = null;
    const register = jest.fn();
    const captureException = jest.fn();
    const logger = {info: jest.fn(), warn: jest.fn(), error: jest.fn()};
    MockPostHog.mockImplementation(
      () =>
        ({
          capture: jest.fn(),
          identify: jest.fn(),
          reset: jest.fn(),
          onFeatureFlags: jest.fn(() => jest.fn()),
          register,
          captureException,
          logger,
        }) as unknown as PostHog,
    );
    const client = createAppAnalytics(
      'phc_test',
      'https://us.i.posthog.com',
      'android',
    );
    expect(register).not.toHaveBeenCalled();
    client.reset();
    expect(register).not.toHaveBeenCalled();
    client.captureException(new Error('boom'));
    expect(captureException).toHaveBeenCalledWith(
      expect.any(Error),
      undefined,
    );
    client.log('info', 'ready');
    expect(logger.info).toHaveBeenCalledWith('ready', undefined);
  });

  test('maps the React Native platform to analytics platform', () => {
    expect(['ios', 'android']).toContain(appAnalyticsPlatform);
    expect(resolveAppAnalyticsPlatform('ios')).toBe('ios');
    expect(resolveAppAnalyticsPlatform('android')).toBe('android');
  });
});
