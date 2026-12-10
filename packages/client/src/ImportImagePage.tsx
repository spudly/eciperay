import {
  ImportImagePage as ImportImagePageView,
  type ImportImagePageProps,
} from '@spudly/ui';

export type {ImportImagePageProps} from '@spudly/ui';

/**
 * ImportImagePage (#1002, DS #1137 migration): the
 * import-from-image view — the "Import from Image" title, the
 * two bare pick intents (camera and photo library), the loading
 * skeleton shown while an import is in flight, the host error
 * alert, and the duplicate-override "Import anyway" action.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's ImportImagePage
 * host wrapper and native's ImportImageScreen both render this
 * module imported from @eciperay/client instead of importing
 * the page from @spudly/ui directly. Everything the DS audit
 * leaves app-side stays in those hosts: the camera/library
 * picker invocation, the import mutation, the duplicate
 * detection and retained capture, and navigation.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992, and FeedbackPage, #1000):
 * @spudly/ui exports pages only from its root, and the DS
 * ImportImagePage's widgets (BigFooterShell, Alert, Button,
 * FormScreenLayout, Text, and TextSkeleton — design-system
 * `main` src/pages/eciperay/ImportImagePage.tsx) live at
 * internal DS paths and only the DS page itself may compose
 * them. Each is genuinely reused across many DS pages, so per
 * the issue's step 2 they stay behind the DS page export. So
 * this host copy delegates to the DS-exported ImportImagePage
 * view, passing every prop straight through, and re-exports
 * `ImportImagePageProps`, the prop type host modules consume.
 * Behavior is exactly the DS page's. The full inlined copy can
 * replace this delegation unchanged once the DS exports the
 * widgets from the package root and this host bumps @spudly/ui.
 */
export function ImportImagePage(props: ImportImagePageProps) {
  return <ImportImagePageView {...props} />;
}
