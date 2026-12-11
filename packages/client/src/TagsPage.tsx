import {
  TagsPage as TagsPageView,
  type TagsPageProps,
} from '@spudly/ui';

export type {
  TagsPageOperationResult,
  TagsPageProps,
  TagsPageTag,
} from '@spudly/ui';

/**
 * TagsPage (#1021, DS #1137 migration): the tag management
 * view — the controlled create form (name + color swatches),
 * the tag list with its per-row Edit/Delete actions and
 * eligibility flags, the inline edit form (name + color draft
 * with Save/Cancel), the loading skeleton rows, the page-level
 * error alert for a failed create/save/delete, the admin
 * section nav, and the footer when the host supplies one.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's TagsPage host
 * wrapper and native's TagsScreen both render this module
 * imported from @eciperay/client instead of importing the page
 * from @spudly/ui directly. Everything the DS audit leaves
 * app-side stays in those hosts: the tags query, the
 * create/update/delete mutations, the hex ↔ color-name
 * conversion at the API boundary, the changed-fields-only save
 * rule, and the admin nav destinations.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992, and FeedbackPage, #1000): @spudly/ui
 * exports pages only from its root, and the DS TagsPage's
 * widgets (BigFooterShell, AdminSectionNav, Alert, Badge,
 * Button, Card, Col, ColorPickerField, BoxSkeleton,
 * LoadingScope, ScreenContainer, Text, TextField, and
 * TrailingActionsRow — design-system `main`
 * src/pages/eciperay/TagsPage.tsx) live at internal DS paths
 * and only the DS page itself may compose them. Each is
 * genuinely reused across many DS pages, so per the issue's
 * step 2 they stay behind the DS page export. So this host copy
 * delegates to the DS-exported TagsPage view, passing every
 * prop straight through, and re-exports `TagsPageProps`,
 * `TagsPageTag`, and `TagsPageOperationResult`, the types host
 * modules consume. Behavior is exactly the DS page's. The full
 * inlined copy can replace this delegation unchanged once the
 * DS exports the widgets from the package root and this host
 * bumps @spudly/ui. The published @spudly/ui 17.2.0 surface
 * carries every prop this delegation uses (verified against
 * its shipped `TagsPage.d.ts`, identical to DS `main`).
 */
export function TagsPage(props: TagsPageProps) {
  return <TagsPageView {...props} />;
}
