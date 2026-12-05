import {serverLog} from './posthogLogs.js';

/**
 * Handled-failure telemetry (#838): best-effort paths fail by design — the
 * request already succeeded, or the caller already got its answer — so
 * their failures used to exist only as assorted warning lines in the
 * server logs, and a path could fail for days (the #826 auto image model
 * retirement) before a human noticed. Every such failure now also emits
 * ONE uniform `Handled failure` line to the PostHog log pipeline with a
 * stable `failure_kind` and `failure_signature`, so the daily triage can
 * count failures per kind, spot any nonzero day, and detect a signature
 * it has never seen — see docs/prod-verification.md for the queries.
 *
 * Attributes are classification only: never tokens, URLs beyond a host,
 * or user content (the same privacy rule as the #805 auth telemetry).
 */
export type HandledFailureKind =
  | 'auto_recipe_image'
  | 'auth_session'
  | 'recipe_image_generation'
  | 'recipe_import';

/**
 * A stable, low-cardinality signature for an error: its class name, plus
 * its HTTP status when it carries a numeric one (the provider error
 * shape). The message is deliberately excluded — messages carry variable
 * text and would explode the signature cardinality the triage diffs on.
 */
export const failureSignatureFor = (error: unknown): string => {
  if (error instanceof Error) {
    const name = error.name || 'Error';
    const status = (error as {status?: unknown}).status;
    return typeof status === 'number' ? `${name}:${status}` : name;
  }
  return 'unknown';
};

export const recordHandledFailure = (
  kind: HandledFailureKind,
  signature: string,
  attributes?: Record<string, string | number | boolean>,
): void => {
  serverLog('warn', 'Handled failure', {
    handled_failure: true,
    failure_kind: kind,
    failure_signature: signature,
    ...attributes,
  });
};
