import {
  ImportUrlPage as ImportUrlPageView,
  type ImportUrlPageProps,
} from '@spudly/ui';

export type {ImportUrlPageProps} from '@spudly/ui';

/**
 * ImportUrlPage (#1005, DS #1137 migration): the
 * import-from-URL view — the "Import from URL" title, the
 * controlled URL field (the value and every edit cross as
 * props, so the host reads the URL at submit), the host error
 * alert, and the Import action, disabled on a blank URL and
 * showing its loading label while an import is in flight.
 * Enter in the field submits, guarded exactly like the Import
 * button.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's ImportUrlPage
 * host wrapper and native's ImportUrlScreen both render this
 * module imported from @eciperay/client instead of importing
 * the page from @spudly/ui directly. Everything the DS audit
 * leaves app-side stays in those hosts: the URL state, the
 * import mutation, the duplicate detection, and navigation.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992, and FeedbackPage, #1000):
 * @spudly/ui exports pages only from its root, and the DS
 * ImportUrlPage's widgets (BigFooterShell, Alert, Button,
 * FormScreenLayout, Text, and TextField — design-system
 * `main` src/pages/eciperay/ImportUrlPage.tsx) live at
 * internal DS paths and only the DS page itself may compose
 * them. Each is genuinely reused across many DS pages, so per
 * the issue's step 2 they stay behind the DS page export. So
 * this host copy delegates to the DS-exported ImportUrlPage
 * view, passing every prop straight through, and re-exports
 * `ImportUrlPageProps`, the prop type host modules consume.
 * Behavior is exactly the DS page's. The full inlined copy can
 * replace this delegation unchanged once the DS exports the
 * widgets from the package root and this host bumps @spudly/ui.
 */
export function ImportUrlPage(props: ImportUrlPageProps) {
  return <ImportUrlPageView {...props} />;
}
