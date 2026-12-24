import {vi} from 'vitest';

import {recipeViewHistoryStorage} from './recipeViewHistoryStorage.js';

describe('recipeViewHistoryStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('reads, writes, and removes via localStorage', () => {
    void recipeViewHistoryStorage.setItem('test-key', 'value');
    expect(recipeViewHistoryStorage.getItem('test-key')).toBe('value');
    void recipeViewHistoryStorage.removeItem('test-key');
    expect(recipeViewHistoryStorage.getItem('test-key')).toBeNull();
  });

  // #1380: the signed-in landing's recently-viewed queryFn runs this
  // storage during server rendering, where Web Storage does not
  // exist — absent storage must read as empty and write as a no-op
  // instead of throwing (the throw failed the landing's Suspense
  // boundary on the server: production React error #419).
  test('is inert when localStorage does not exist (server render)', () => {
    vi.stubGlobal('localStorage', undefined);
    try {
      expect(recipeViewHistoryStorage.getItem('test-key')).toBeNull();
      expect(() =>
        recipeViewHistoryStorage.setItem('test-key', 'value'),
      ).not.toThrow();
      expect(() => recipeViewHistoryStorage.removeItem('test-key')).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
