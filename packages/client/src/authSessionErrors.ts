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

