/**
 * Persistence for a meal plan's shopping-list check-off state (#323).
 * The list is derived server-side (no stored list or checked field), so
 * checked line keys are kept in localStorage, keyed by user and plan -
 * following the established per-user UI-state pattern (analyticsConsent,
 * feedbackPreference, AI-session restore keys) - so checks survive a
 * reload without leaking across accounts or plans.
 */
export const shoppingListCheckedStorageKey = (
  userId: string,
  planId: string,
): string => `eciperay:shopping-list-checked:${userId}:${planId}`;

export const readShoppingListCheckedKeys = (
  userId: string,
  planId: string,
): Set<string> => {
  try {
    const raw = localStorage.getItem(
      shoppingListCheckedStorageKey(userId, planId),
    );
    if (!raw) {
      return new Set();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set();
    }
    return new Set(
      parsed.filter((value): value is string => typeof value === 'string'),
    );
  } catch {
    // Storage unavailable (private mode / quota) or a corrupt value: the
    // list simply starts unchecked, matching the pre-#323 behavior.
    return new Set();
  }
};

/**
 * Writes the checked set, returning whether it was persisted. Callers that keep
 * toggling after a failed write (storage unavailable — private mode / quota)
 * can use the false return to keep basing later toggles on their in-memory set
 * instead of re-reading a stale stored one.
 */
export const writeShoppingListCheckedKeys = (
  userId: string,
  planId: string,
  checkedKeys: ReadonlySet<string>,
): boolean => {
  try {
    const key = shoppingListCheckedStorageKey(userId, planId);
    if (checkedKeys.size === 0) {
      localStorage.removeItem(key);
      return true;
    }
    localStorage.setItem(key, JSON.stringify([...checkedKeys]));
    return true;
  } catch {
    // Storage unavailable (private mode / quota): the checked state
    // simply will not survive a reload.
    return false;
  }
};
