import {
  ImportReviewPage as ImportReviewPageView,
  type ImportReviewPageProps,
} from '@spudly/ui';

export type {
  ImportReviewPageProps,
  ImportReviewProvenanceOption,
} from '@spudly/ui';

/**
 * ImportReviewPage (#1003, DS #1137 migration): the import
 * review step — the "Review Import" heading and hint naming the
 * imported recipe's version, the optional hero image, the parsed
 * recipe's preview in its PreviewCard, the optional provenance
 * type selection (with the free-text value field revealed only
 * for a selected type that requires one), the host error alert,
 * and the two bare intents: accept ("Looks good") and start
 * edits ("Make edits"), each with its pending state.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's ImportReviewPage
 * host wrapper and native's ImportReviewScreen both render this
 * module imported from @eciperay/client instead of importing
 * the page from @spudly/ui directly. Everything the DS audit
 * leaves app-side stays in those hosts: the recipe fetch, the
 * provenance seeding/resolution/save, the accept and start-edits
 * mutations, and navigation.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992, and FeedbackPage, #1000): @spudly/ui
 * exports pages only from its root, and the DS
 * ImportReviewPage's widgets and view (BigFooterShell, Alert,
 * RecipePreviewView, Button, ButtonRow, FormScreenLayout,
 * PreviewCard, SelectField, TextField, Text, and Thumbnail —
 * design-system `main` src/pages/eciperay/ImportReviewPage.tsx)
 * live at internal DS paths and only the DS page itself may
 * compose them. Each is genuinely reused across many DS pages
 * (RecipePreviewView is also composed by AiSessionPage), so per
 * the issue's step 2 they stay behind the DS page export. So
 * this host copy delegates to the DS-exported ImportReviewPage
 * view, passing every prop straight through, and re-exports
 * `ImportReviewPageProps` and `ImportReviewProvenanceOption`,
 * the prop types host modules consume. Behavior is exactly the
 * DS page's. The full inlined copy can replace this delegation
 * unchanged once the DS exports the widgets from the package
 * root and this host bumps @spudly/ui.
 */
export function ImportReviewPage(props: ImportReviewPageProps) {
  return <ImportReviewPageView {...props} />;
}
