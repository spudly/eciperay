import {errorMessage} from './errorMessage.js';

describe('errorMessage', () => {
  test('returns error.message for Error instances', () => {
    expect(errorMessage(new Error('Something went wrong'))).toBe(
      'Something went wrong',
    );
  });

  test('returns fallback for non-Error values', () => {
    const nonErrorValues: unknown[] = ['just a string', 42, null, undefined];
    for (const value of nonErrorValues) {
      expect(errorMessage(value)).toBe('An unexpected error occurred');
    }
  });
});
