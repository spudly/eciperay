import {
  LegalDocumentPage as LegalDocumentPageView,
  type LegalDocumentPageProps,
} from '@spudly/ui';

// Every DS page type is re-exported here so the host modules
// that consume them — the page's dedicated test, the story
// fixtures, and the stories — take them from @eciperay/client
// instead of @spudly/ui directly.
export type {
  LegalDocumentBlock,
  LegalDocumentLink,
  LegalDocumentPageProps,
  LegalDocumentSection,
  LegalDocumentSpan,
} from '@spudly/ui';

/**
 * LegalDocumentPage (#1007, DS #1137 migration): the legal
 * document view — one parameterized page serves both the
 * privacy policy and the terms of service, driven entirely by
 * its content props: the document title, the pre-formatted
 * last-updated date (rendered through the voice's last-updated
 * formatter), and the sections of paragraph and bullet-list
 * blocks built from text / strong / code / link spans, inside
 * the full public frame (brand wordmark and sign-in link in
 * the header row, the host's legal footer below).
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (#1033, the shared package both hosts already depend on), with
 * its fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's PrivacyPolicyPage
 * and TermsOfServicePage both render this module imported from
 * @eciperay/client instead of importing the page from @spudly/ui
 * directly. Everything the DS audit leaves app-side stays in
 * those hosts: the legal text itself (built at render time from
 * the Lingui catalogs), routing, document head/SEO, and the
 * analytics consent banner.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992, and FeedbackPage, #1000):
 * @spudly/ui exports pages only from its root, and the DS
 * LegalDocumentPage's widgets (BigFooterShell, BrandLink,
 * BulletList, Row, Col, ProseColumn, ScreenContainer, Text, and
 * TextLink — design-system `main`
 * src/pages/eciperay/LegalDocumentPage.tsx) live at internal DS
 * paths and only the DS page itself may compose them. Each is
 * genuinely reused across many DS pages, so per the issue's
 * step 2 they stay behind the DS page export. So this host copy
 * delegates to the DS-exported LegalDocumentPage view, passing
 * every prop straight through, and re-exports the prop and
 * content-model types host modules consume. Behavior is exactly
 * the DS page's. The full inlined copy can replace this
 * delegation unchanged once the DS exports the widgets from the
 * package root and this host bumps @spudly/ui.
 */
export function LegalDocumentPage(props: LegalDocumentPageProps) {
  return <LegalDocumentPageView {...props} />;
}
