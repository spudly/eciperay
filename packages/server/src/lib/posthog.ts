import {
  PostHog,
  setupExpressErrorHandler,
  setupExpressRequestContext,
} from 'posthog-node';
import type {EventMessage} from 'posthog-node';
import {sanitizeAnalyticsProperties} from '@eciperay/client/sanitizeAnalyticsProperties';

const DEFAULT_POSTHOG_HOST = 'https://us.i.posthog.com';

let client: PostHog | null = null;

/**
 * Deployment identity for every server event (#1130). All Fly environments
 * (production, the persistent preview, per-PR review apps, staging slots)
 * share one PostHog project, and server events otherwise record no host,
 * app, or build — a stale pre-#641 deployment sharing the project produced
 * `column r.status does not exist` hits in Dec 2026 that could not be
 * attributed to any app or build. Fly injects FLY_APP_NAME at runtime for
 * every app, and the Dockerfile already bakes GITHUB_SHA into the image;
 * stamping both on every event makes the next such hit name its source.
 */
export const deploymentProperties = (): Record<string, string> => {
  const properties: Record<string, string> = {};
  const flyAppName = process.env['FLY_APP_NAME'];
  if (flyAppName) {
    properties['fly_app_name'] = flyAppName;
  }
  const githubSha = process.env['GITHUB_SHA'];
  if (githubSha) {
    properties['github_sha'] = githubSha;
  }
  return properties;
};

export const stampDeploymentProperties = (event: EventMessage): EventMessage => {
  const deployment = deploymentProperties();
  if (Object.keys(deployment).length === 0) {
    return event;
  }
  return {
    ...event,
    properties: {...event.properties, ...deployment},
  };
};

export const getPostHogClient = (): PostHog | null => {
  if (client) {
    return client;
  }

  const apiKey = process.env['POSTHOG_KEY'] ?? '';
  if (apiKey.length === 0) {
    return null;
  }

  const host = process.env['POSTHOG_HOST'] ?? DEFAULT_POSTHOG_HOST;
  client = new PostHog(apiKey, {
    host,
    enableExceptionAutocapture: true,
    // beforeSend also covers autocaptured $exception events from the
    // Express error handler, which never pass through captureServerException.
    beforeSend: stampDeploymentProperties,
  });
  return client;
};

export const captureServerException = (
  error: unknown,
  distinctId?: string,
  properties?: Record<string, unknown>,
) => {
  const posthog = getPostHogClient();
  if (!posthog) {
    return;
  }
  posthog.captureException(error, {
    distinctId,
    properties: sanitizeAnalyticsProperties({
      ...properties,
      ...deploymentProperties(),
    }),
  });
};

export const attachPostHogExpress = (app: {
  use: (middleware: unknown) => unknown;
}) => {
  const posthog = getPostHogClient();
  if (!posthog) {
    return;
  }
  setupExpressRequestContext(posthog, app);
  setupExpressErrorHandler(posthog, app);
};

export const shutdownPostHog = async () => {
  if (!client) {
    return;
  }
  /* c8 ignore next 3 -- PostHog shutdown flushes over the network */
  await client.shutdown();
  client = null;
};
