import type {RecipeImportFailureKind} from './analyticsEvents.js';
import type {ApiError} from './createApiClient.js';

/**
 * Classifies a failed recipe import attempt into the `failure_kind`
 * vocabulary of the `recipe_import_failed` event (#1341), keyed only
 * on the API client's typed error classification (#1336): the typed
 * network error, the HTTP status, the server's machine-readable error
 * code (e.g. `blocked_by_site`, #1352), and the SyntaxError rethrown
 * for a malformed body. Raw messages/paths never become property
 * values.
 * Duplicate-recipe warnings are not classified here — hosts treat
 * them as interactive warnings, not failures.
 */
export const classifyRecipeImportFailure = (
  error: unknown,
): RecipeImportFailureKind => {
  const apiError = error as ApiError | null | undefined;
  // The server's bot-challenge code (#1352) outranks the status-based
  // mapping: it arrives as a 422, which would otherwise read as a
  // plain validation_error and hide that the site blocked the fetch.
  if (apiError?.code === 'blocked_by_site') {
    return 'blocked_by_site';
  }
  if (apiError?.code === 'network_error' || apiError?.status === 0) {
    return 'network_error';
  }
  if (error instanceof SyntaxError) {
    return 'parse_error';
  }
  if (typeof apiError?.status === 'number' && apiError.status > 0) {
    return apiError.status === 400 || apiError.status === 422
      ? 'validation_error'
      : 'http_error';
  }
  return 'unknown_error';
};
