import type {RecipeViewHistoryStorage} from '@eciperay/client';

/**
 * A Web Storage view of the browser's `localStorage` for the recipe
 * view history. Every access goes through `globalThis.localStorage?`
 * (the same shape as authSessionCookieStorage's lazy view): the
 * signed-in landing's recently-viewed read runs this storage's
 * `getItem` from its queryFn, and since the #1229 tranche-5 suspense
 * conversion that queryFn also runs during server rendering, where
 * there is no Web Storage — a bare `localStorage` reference threw a
 * ReferenceError there, the landing's Suspense boundary could not
 * finish on the server, and React switched it to client rendering
 * (production React error #419, #1380). Absent storage reads as an
 * empty history and writes are no-ops, so the server renders the
 * empty recently-viewed section and the client fetches its real
 * history after hydration (the SSR loader deliberately never
 * prefetches this browser-local read — see browseLandingLoaders).
 */
export const recipeViewHistoryStorage: RecipeViewHistoryStorage = {
  getItem: (key: string) => globalThis.localStorage?.getItem(key) ?? null,
  setItem: (key: string, value: string) => {
    globalThis.localStorage?.setItem(key, value);
  },
  removeItem: (key: string) => {
    globalThis.localStorage?.removeItem(key);
  },
};
