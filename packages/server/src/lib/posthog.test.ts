import {afterEach, describe, expect, jest, test} from '@jest/globals';
import nock from 'nock';

import {
  attachPostHogExpress,
  captureServerException,
  deploymentProperties,
  getPostHogClient,
  shutdownPostHog,
  stampDeploymentProperties,
} from './posthog.js';

describe('posthog', () => {
  const originalKey = process.env['POSTHOG_KEY'];
  const originalHost = process.env['POSTHOG_HOST'];
  const originalFlyAppName = process.env['FLY_APP_NAME'];
  const originalGithubSha = process.env['GITHUB_SHA'];

  afterEach(async () => {
    if (getPostHogClient()) {
      nock('https://us.i.posthog.com')
        .post(/\/batch\/?/)
        .reply(200, {status: 1});
      await shutdownPostHog();
    }
    process.env['POSTHOG_KEY'] = originalKey;
    process.env['POSTHOG_HOST'] = originalHost;
    if (originalFlyAppName === undefined) {
      delete process.env['FLY_APP_NAME'];
    } else {
      process.env['FLY_APP_NAME'] = originalFlyAppName;
    }
    if (originalGithubSha === undefined) {
      delete process.env['GITHUB_SHA'];
    } else {
      process.env['GITHUB_SHA'] = originalGithubSha;
    }
  });

  test('returns null when PostHog key is unset', async () => {
    delete process.env['POSTHOG_KEY'];
    expect(getPostHogClient()).toBeNull();
    captureServerException(new Error('boom'));
    attachPostHogExpress({use: jest.fn()});
    await shutdownPostHog();
  });

  test('attaches express middleware when configured', () => {
    process.env['POSTHOG_KEY'] = 'phc_test';
    delete process.env['POSTHOG_HOST'];
    const use = jest.fn();
    const firstClient = getPostHogClient();
    const secondClient = getPostHogClient();
    expect(firstClient).not.toBeNull();
    expect(secondClient).toBe(firstClient);
    captureServerException(new Error('boom'), 'user-1', {
      route: '/api/recipes',
    });
    attachPostHogExpress({use});
    expect(use).toHaveBeenCalled();
  });

  test('deploymentProperties names the Fly app and build when present', () => {
    process.env['FLY_APP_NAME'] = 'pr-641-spudly-eciperay';
    process.env['GITHUB_SHA'] = 'abc123';
    expect(deploymentProperties()).toEqual({
      fly_app_name: 'pr-641-spudly-eciperay',
      github_sha: 'abc123',
    });
  });

  test('deploymentProperties omits unset deployment values', () => {
    delete process.env['FLY_APP_NAME'];
    delete process.env['GITHUB_SHA'];
    expect(deploymentProperties()).toEqual({});
  });

  test('stampDeploymentProperties stamps every event and keeps its own properties', () => {
    process.env['FLY_APP_NAME'] = 'eciperay-next';
    process.env['GITHUB_SHA'] = 'def456';
    const stamped = stampDeploymentProperties({
      event: '$exception',
      properties: {route: '/api/public/recipes'},
    });
    expect(stamped.properties).toEqual({
      route: '/api/public/recipes',
      fly_app_name: 'eciperay-next',
      github_sha: 'def456',
    });
  });

  test('stampDeploymentProperties leaves events untouched outside a deployment', () => {
    delete process.env['FLY_APP_NAME'];
    delete process.env['GITHUB_SHA'];
    const event = {event: '$exception', properties: {route: '/api/recipes'}};
    expect(stampDeploymentProperties(event)).toBe(event);
  });
});
