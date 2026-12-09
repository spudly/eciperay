import type {Session} from '@supabase/supabase-js';

import type {ClearStoredSession} from './authSessionLifecycle.js';

/**
 * The async storage surface {@link createClearStoredSession} needs. Web
 * binds an adapter over `localStorage`; the app binds one over
 * AsyncStorage.
 */
export type AuthSessionStorage = {
  getAllKeys: () => Promise<readonly string[]>;
  getItem: (key: string) => Promise<string | null>;
  removeMany: (keys: readonly string[]) => Promise<void>;
};

/**
 * Supabase persists the session in storage under `sb-<project>-auth-token`
 * (plus a `-user` companion key). When signOut itself fails before removing
 * the session (e.g. the storage removal rejects), removing those keys
 * directly is the last resort that keeps a reload from resurrecting the
 * dead session.
 */
const SUPABASE_AUTH_STORAGE_KEY = /^sb-.+-auth-token(-user)?$/;
const SUPABASE_AUTH_MAIN_KEY = /^sb-.+-auth-token$/;

/**
 * This client's own Supabase storage keys. supabase-js derives its default
 * storage key from the client URL — `sb-<hostname's first label>-auth-token`,
 * plus a `-user` companion — so the fallback clear is scoped to exactly those
 * two keys: scanning every `sb-*-auth-token` key could delete (or be confused
 * by) another Supabase project's session stored on the same origin. Returns
 * null when the configured URL cannot produce a key, in which case the
 * caller falls back to the pattern scan.
 */
export const supabaseAuthStorageKeys = (
  supabaseUrl: string,
): string[] | null => {
  try {
    const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
    if (!projectRef) {
      return null;
    }
    const mainKey = `sb-${projectRef}-auth-token`;
    return [mainKey, `${mainKey}-user`];
  } catch {
    return null;
  }
};

const resolveStorageKeys = async (
  storage: AuthSessionStorage,
  ownKeys: readonly string[] | null,
): Promise<string[]> => {
  if (ownKeys) {
    const present = await Promise.all(
      ownKeys.map(async key => {
        const value = await storage.getItem(key);
        if (value === null) {
          return null;
        }
        return key;
      }),
    );
    return present.filter((key): key is string => key !== null);
  }
  const allKeys = await storage.getAllKeys();
  return allKeys.filter(key => SUPABASE_AUTH_STORAGE_KEY.test(key));
};

type StoredIdentity = {
  identityBaseline: string | null;
  belongsToRejectedSession: boolean;
};

const readStoredIdentity = async (
  storage: AuthSessionStorage,
  mainKey: string | undefined,
  session: Session,
): Promise<StoredIdentity> => {
  if (!mainKey) {
    return {identityBaseline: null, belongsToRejectedSession: true};
  }
  const stored = await storage.getItem(mainKey);
  if (!stored) {
    return {identityBaseline: null, belongsToRejectedSession: true};
  }
  try {
    const parsed: unknown = JSON.parse(stored);
    const storedToken =
      parsed !== null && typeof parsed === 'object' && 'access_token' in parsed
        ? (parsed as {access_token?: unknown}).access_token
        : undefined;
    if (
      typeof storedToken === 'string' &&
      storedToken !== session.access_token
    ) {
      return {identityBaseline: stored, belongsToRejectedSession: false};
    }
  } catch {
    // Unparseable stored value: it cannot belong to a working newer
    // session, so it is safe to remove.
  }
  return {identityBaseline: stored, belongsToRejectedSession: true};
};

const removeStoredKeys = async (
  storage: AuthSessionStorage,
  keys: string[],
  mainKey: string | undefined,
  identityBaseline: string | null,
): Promise<boolean> => {
  if (keys.length === 0) {
    return true;
  }
  if (identityBaseline !== null && mainKey) {
    // Confirm the identity immediately before removal: a value that
    // changed since the identity read is a replacement session
    // persisted in between, and its keys must be spared.
    const confirmed = await storage.getItem(mainKey);
    if (confirmed !== identityBaseline) {
      return false;
    }
  }
  await storage.removeMany(keys);
  return true;
};

const clearStoredSession = async (
  storage: AuthSessionStorage,
  ownStorageKeys: readonly string[] | null | undefined,
  session: Session,
): Promise<boolean> => {
  try {
    const ownKeys = ownStorageKeys ?? null;
    const keys = await resolveStorageKeys(storage, ownKeys);
    const mainKey = ownKeys
      ? ownKeys[0]
      : keys.find(key => SUPABASE_AUTH_MAIN_KEY.test(key));
    const {identityBaseline, belongsToRejectedSession} =
      await readStoredIdentity(storage, mainKey, session);
    if (!belongsToRejectedSession) {
      return false;
    }
    return await removeStoredKeys(storage, keys, mainKey, identityBaseline);
  } catch {
    // Storage unavailable (private mode / quota): nothing more can be
    // cleared locally; the caller still surfaces the sign-out failure and
    // runs the signed-out cleanup.
    return true;
  }
};

/**
 * Builds the persisted-session clear both hosts inject. With
 * `ownStorageKeys` (web) the clear is scoped to those keys; without them
 * it scans for the Supabase auth-token pattern (app). It is
 * identity-aware: it removes the session only if it still belongs to
 * the rejected session, sparing a replacement persisted concurrently.
 * Identity is confirmed immediately before removal (no compare-and-swap).
 */
export const createClearStoredSession = (
  storage: AuthSessionStorage,
  ownStorageKeys?: readonly string[] | null,
): ClearStoredSession => {
  return async (session: Session): Promise<boolean> =>
    clearStoredSession(storage, ownStorageKeys, session);
};
