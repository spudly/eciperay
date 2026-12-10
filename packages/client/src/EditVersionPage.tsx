import {
  EditVersionPage as EditVersionPageView,
  type EditVersionPageProps,
} from '@spudly/ui';

export type {EditVersionPageProps} from '@spudly/ui';

/**
 * EditVersionPage (#999, DS #1137 migration): the shell half of
 * Eciperay's edit-draft-version screen — the scrolling
 * container, the "Edit Draft (vN)" heading, the imported-draft
 * banner, and the host-composed change summary around the recipe
 * form.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's EditVersionPage host
 * wrapper and native's EditVersionScreen both render this module
 * imported from @eciperay/client instead of importing the page
 * from @spudly/ui directly.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992, and EditRecipePage, #998): @spudly/ui
 * exports pages only from its root, and the DS EditVersionPage's
 * widgets (BigFooterShell, Alert, TextField, ScreenContainer,
 * Text, and TextLink — design-system `main`
 * src/pages/eciperay/EditVersionPage.tsx) live at internal DS
 * paths and only the DS page itself may compose them. Each is
 * genuinely reused across many DS pages, so per the issue's
 * step 2 they stay behind the DS page export. So this host copy
 * delegates to the DS-exported EditVersionPage view, passing the
 * version number, change summary, import-banner props, the
 * optional edit-name field props (#964), the not-editable state
 * with its back link, the footer, and the host-composed form
 * (this page's children) straight through, and re-exports the
 * prop types host modules consume. Behavior is exactly the DS
 * page's, including its not-editable state: the error line and
 * the optional back link render instead of the children (the
 * locked version's form never mounts). The full inlined copy can
 * replace this delegation unchanged once the DS exports the
 * widgets from the package root and this host bumps @spudly/ui.
 */
export function EditVersionPage(props: EditVersionPageProps) {
  return <EditVersionPageView {...props} />;
}
