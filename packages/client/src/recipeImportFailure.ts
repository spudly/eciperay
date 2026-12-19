import type {RecipeImportFailureKind} from './analyticsEvents.js';
import type {ApiError} from './createApiClient.js';

/**
 * Classifies a failed recipe import attempt into the `failure_kind`
 * vocabulary of the `recipe_import_failed` analytics event (#1341),
 * keyed only on the API client's typed error classification (#1336):
 * the typed network error (code 'network_error' / status 0), the HTTP
 * status, and the SyntaxError the client rethrows for a malformed
 * body. Raw error messages and endpoint paths never become property
 * values. A duplicate-recipe warning is not classified here — hosts
 * treat it as an interactive warning, not a failure, and do not fire
 * the event for it.
 */
export const classifyRecipeImportFailure = (
  error: unknown,
): RecipeImportFailureKind => {
  const apiError = error as ApiError | null | undefined;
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
