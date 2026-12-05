import {jest} from '@jest/globals';

const mockServerLog = jest.fn();

jest.unstable_mockModule('./posthogLogs.js', () => ({
  serverLog: mockServerLog,
}));

const {failureSignatureFor, recordHandledFailure} =
  await import('./handledFailures.js');

describe('failureSignatureFor', () => {
  test('uses the error class name when there is no status', () => {
    expect(failureSignatureFor(new TypeError('boom'))).toBe('TypeError');
  });

  test('appends a numeric status when the error carries one', () => {
    const error = new Error('provider said no') as Error & {status?: unknown};
    error.name = 'APIError';
    error.status = 404;
    expect(failureSignatureFor(error)).toBe('APIError:404');
  });

  test('ignores a non-numeric status', () => {
    const error = new Error('nope') as Error & {status?: unknown};
    error.status = '404';
    expect(failureSignatureFor(error)).toBe('Error');
  });

  test('falls back to Error for an empty error name', () => {
    const error = new Error('nameless');
    error.name = '';
    expect(failureSignatureFor(error)).toBe('Error');
  });

  test('returns unknown for non-error values', () => {
    expect(failureSignatureFor('a string failure')).toBe('unknown');
    expect(failureSignatureFor(null)).toBe('unknown');
  });
});

describe('recordHandledFailure', () => {
  test('emits the uniform handled-failure line to the PostHog pipeline', () => {
    recordHandledFailure('auto_recipe_image', 'APIError:404', {
      recipeId: 'recipe-1',
    });
    expect(mockServerLog).toHaveBeenCalledWith('warn', 'Handled failure', {
      handled_failure: true,
      failure_kind: 'auto_recipe_image',
      failure_signature: 'APIError:404',
      recipeId: 'recipe-1',
    });
  });

  test('emits without extra attributes when none are given', () => {
    recordHandledFailure('auth_session', 'missing_token');
    expect(mockServerLog).toHaveBeenCalledWith('warn', 'Handled failure', {
      handled_failure: true,
      failure_kind: 'auth_session',
      failure_signature: 'missing_token',
    });
  });
});
