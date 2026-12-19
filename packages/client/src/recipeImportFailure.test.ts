import type {ApiError} from './createApiClient.js';
import {classifyRecipeImportFailure} from './recipeImportFailure.js';

const apiError = (fields: {code?: string; status?: number}): ApiError => {
  const error: ApiError = new Error('boom');
  Object.assign(error, fields);
  return error;
};

describe('classifyRecipeImportFailure (#1341)', () => {
  test('maps the typed network error to network_error', () => {
    expect(
      classifyRecipeImportFailure(
        apiError({code: 'network_error', status: 0}),
      ),
    ).toBe('network_error');
    expect(classifyRecipeImportFailure(apiError({status: 0}))).toBe(
      'network_error',
    );
    expect(
      classifyRecipeImportFailure(apiError({code: 'network_error'})),
    ).toBe('network_error');
  });

  test('maps a SyntaxError to parse_error', () => {
    expect(
      classifyRecipeImportFailure(new SyntaxError('Unexpected token')),
    ).toBe('parse_error');
  });

  test('maps HTTP 400/422 to validation_error and other statuses to http_error', () => {
    expect(classifyRecipeImportFailure(apiError({status: 400}))).toBe(
      'validation_error',
    );
    expect(classifyRecipeImportFailure(apiError({status: 422}))).toBe(
      'validation_error',
    );
    expect(classifyRecipeImportFailure(apiError({status: 500}))).toBe(
      'http_error',
    );
    expect(
      classifyRecipeImportFailure(
        apiError({code: 'duplicate_recipe', status: 409}),
      ),
    ).toBe('http_error');
    expect(classifyRecipeImportFailure(apiError({status: 401}))).toBe(
      'http_error',
    );
  });

  test('maps the server blocked_by_site code to blocked_by_site, outranking its 422 status (#1352)', () => {
    expect(
      classifyRecipeImportFailure(
        apiError({code: 'blocked_by_site', status: 422}),
      ),
    ).toBe('blocked_by_site');
  });

  test('maps untyped failures to unknown_error without leaking raw strings', () => {
    expect(classifyRecipeImportFailure(new Error('Failed to read file'))).toBe(
      'unknown_error',
    );
    expect(classifyRecipeImportFailure('nope')).toBe('unknown_error');
    expect(classifyRecipeImportFailure(null)).toBe('unknown_error');
    const missing: unknown = undefined;
    expect(classifyRecipeImportFailure(missing)).toBe('unknown_error');
  });
});
