import {feedbackShortcutStorage} from './feedbackShortcutStorage.js';

describe('feedbackShortcutStorage', () => {
  test('round-trips values through localStorage', () => {
    feedbackShortcutStorage.setItem('feedback-shortcut', 'ctrl+/');
    expect(feedbackShortcutStorage.getItem('feedback-shortcut')).toBe('ctrl+/');
    expect(localStorage.getItem('feedback-shortcut')).toBe('ctrl+/');
  });

  test('returns null for a missing key', () => {
    expect(feedbackShortcutStorage.getItem('never-set')).toBeNull();
  });

  test('removes values', () => {
    feedbackShortcutStorage.setItem('feedback-shortcut', 'ctrl+/');
    feedbackShortcutStorage.removeItem('feedback-shortcut');
    expect(feedbackShortcutStorage.getItem('feedback-shortcut')).toBeNull();
  });
});
