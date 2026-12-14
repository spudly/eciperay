/**
 * Marker the full-app SSR document puts on the root element when its
 * content was server-rendered for hydration (#984 tranche T1): the
 * client entry hydrates a root carrying `data-ssr-root="true"` with
 * content inside it, and client-renders every other root.
 *
 * The marker matters because the older bespoke SSR routes (#304,
 * #622) also stream content into #root, but only as a page fragment —
 * the client has always taken those over with a fresh client render,
 * and hydrating the full app tree against a fragment would mismatch.
 * Their documents do not carry the marker, so their takeover is
 * unchanged; the full-app SSR document (later #984 tranches) sets it.
 */
export const SSR_ROOT_ATTRIBUTE = 'data-ssr-root';

export const isSsrPreRenderedRoot = (root: HTMLElement): boolean =>
  root.getAttribute(SSR_ROOT_ATTRIBUTE) === 'true' && root.hasChildNodes();
