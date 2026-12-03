import type {ApiError} from './createApiClient.js';

/**
 * The server's requireAuth middleware rejects a stale bearer token with HTTP
 * 401 and this text as both the `error` code and the message (surfaced verbatim
 * by createApiClient). Any of the three signals is enough: the status is the
 * sturdiest, the code/message keep detection working for errors built before
 * `status` was attached.
 */
export const INVALID_OR_EXPIRED_TOKEN_MESSAGE = 'Invalid or expired token';

/**
 * When the stored session is already gone (e.g. a failed refresh cleared it),
 * api.ts's getToken returns null, the request goes out with no bearer token,
 * and requireAuth answers 401 with this text instead — the same dead-session
 * situation, so it belongs in the same signed-out recovery.
 */
export const MISSING_AUTHORIZATION_TOKEN_MESSAGE = 'Missing authorization token';

/**
 * A network-level failure from createApiClient (typed `network_error` /
 * status 0), or a raw fetch TypeError if one ever slips through untyped:
 * the API was unreachable, which says nothing about the session's validity.
 */
export const isNetworkError = (error: unknown): boolean => {
  if (!(error instanceof Error)) {
    return false;
  }
  const apiError = error as ApiError;
  return (
    apiError.code === 'network_error' ||
    apiError.status === 0 ||
    (error instanceof TypeError && error.message === 'Failed to fetch')
  );
};

export const isInvalidOrExpiredTokenError = (error: unknown): boolean => {
  if (!(error instanceof Error)) {
    return false;
  }
  const apiError = error as ApiError;
  return (
    apiError.status === 401 ||
    apiError.code === INVALID_OR_EXPIRED_TOKEN_MESSAGE ||
    apiError.message === INVALID_OR_EXPIRED_TOKEN_MESSAGE ||
    apiError.code === MISSING_AUTHORIZATION_TOKEN_MESSAGE ||
    apiError.message === MISSING_AUTHORIZATION_TOKEN_MESSAGE
  );
};

export const NETWORK_SYNC_RETRY_DELAY_MS = 1000;

/**
 * Privacy-safe classification of a token rejection for telemetry (#805):
 * WHY the API rejected the session, in terms of the signals the client
 * actually receives — the HTTP status and the server's machine-readable
 * error code. The client never sees the underlying Supabase error (the
 * server collapses it into the 401 it answers; the server-side lookup in
 * getAuthUser logs that classification itself), and neither the access
 * token nor any other credential is ever part of this shape — only the
 * reason, the status, and the server's error-code string.
 */
export type SessionRejectionClassification = {
  reason: 'missing_authorization_token' | 'invalid_or_expired_token';
  status?: number;
  errorCode?: string;
};

export const classifySessionRejection = (
  error: unknown,
): SessionRejectionClassification => {
  // Callers pass the ApiError from a rejected sync; a non-Error value
  // carries none of the signals below and classifies as a plain
  // invalid/expired rejection.
  const apiError = error as ApiError;
  const classification: SessionRejectionClassification = {
    reason:
      apiError.code === MISSING_AUTHORIZATION_TOKEN_MESSAGE ||
      apiError.message === MISSING_AUTHORIZATION_TOKEN_MESSAGE
        ? 'missing_authorization_token'
        : 'invalid_or_expired_token',
  };
  if (typeof apiError.status === 'number') {
    classification.status = apiError.status;
  }
  if (apiError.code) {
    classification.errorCode = apiError.code;
  }
  return classification;
};

/**
 * The analytics attributes logged when a session is rejected (#805):
 * the classified reason plus the API status / error code when present.
 * Status and code only — never the token or any other credential.
 */
export const sessionRejectionLogAttributes = (
  error: unknown,
): Record<string, string | number> => {
  const rejection = classifySessionRejection(error);
  return {
    rejection_reason: rejection.reason,
    ...(rejection.status === undefined
      ? {}
      : {api_status: rejection.status}),
    ...(rejection.errorCode === undefined
      ? {}
      : {api_error_code: rejection.errorCode}),
  };
};

