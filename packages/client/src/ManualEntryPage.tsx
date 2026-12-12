import {
  ManualEntryPage as ManualEntryPageView,
  type BigFooterData,
} from '@spudly/ui';
import type {ReactNode} from 'react';

export type ManualEntryPageProps = {
  /** The page's content — the composed recipe form this shell frames. */
  children: ReactNode;
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
};

/**
 * ManualEntryPage (#1008, DS #1137 migration): the shell half of
 * Eciperay's manual recipe creation screen — the container and
 * the "Manual Entry" heading around the recipe form (read from
 * the voice object, #539).
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (#1033, the shared package both hosts already depend on), with
 * its fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's ManualEntryPage host
 * wrapper and native's ManualEntryScreen both render this module
 * imported from @eciperay/client instead of importing the page
 * from @spudly/ui directly. Everything the DS audit leaves
 * host-side stays in those hosts: the create mutation, the
 * post-create image upload, and navigation.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * EditRecipePage, #998): @spudly/ui exports pages only from its
 * root, and the DS ManualEntryPage's widgets (BigFooterShell,
 * ScreenContainer, and Text — design-system `main`
 * src/pages/eciperay/ManualEntryPage.tsx) live at internal DS
 * paths and only the DS page itself may compose them. So this
 * host copy delegates to the DS-exported ManualEntryPage view,
 * passing the host-composed form (this page's children) and the
 * footer straight through, and re-exports the prop types host
 * modules consume. Behavior is exactly the DS page's. The full
 * inlined copy can replace this delegation unchanged once the DS
 * exports the widgets from the package root and this host bumps
 * @spudly/ui.
 *
 * Native scroll ownership (#547): the DS shell is in "content"
 * mode — a bounded frame with no ScrollView of its own — because
 * the composed form's ScrollRegion is the screen's single native
 * scroller; the delegation preserves that exactly.
 */
export function ManualEntryPage(props: ManualEntryPageProps) {
  return <ManualEntryPageView {...props} />;
}
