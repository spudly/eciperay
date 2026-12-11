import {
  LandingPage as LandingPageView,
  type LandingPageProps,
} from '@spudly/ui';

// Every DS page type is re-exported here so the host modules
// that consume them — the page's dedicated test, the story
// fixtures, and the stories — take them from @eciperay/client
// instead of @spudly/ui directly.
export type {
  LandingPageConsentBanner,
  LandingPageCta,
  LandingPageFeature,
  LandingPageInstallBanner,
  LandingPageProps,
} from '@spudly/ui';

/**
 * LandingPage (#1006, DS #1137 migration): the signed-out
 * marketing landing — the hero headline and subtitle, the three
 * link CTAs (discover / sign up / get the app, rendered as real
 * anchors through Button's href form), the three fixed feature
 * cards, and the consent / install banners the page renders
 * itself from host-supplied banner data (#879).
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (#1033, the shared package both hosts already depend on), with
 * its fixtures, stories, and test beside it, once. There is no
 * second copy in either host package. No host route renders this
 * module yet: web's `/` route renders the unified landing page
 * since #832, which retired the MarketingLandingPage fork that
 * composed the DS LandingPage for guests, and native never had
 * a LandingPage consumer — so no web or app rewiring applies,
 * exactly the HomePage (#1001) disposition for web. Everything
 * the DS audit leaves app-side stays in the hosts: the copy and
 * hrefs cross as props, and the consent record, analytics
 * wiring, and install dismissal state stay host-side.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * AddRecipeMenuPage, #992, and FeedbackPage, #1000):
 * @spudly/ui exports pages only from its root, and the DS
 * LandingPage's widgets and views (BigFooterShell, Button, Col,
 * Card, CardGrid, ScreenContainer, StackedButtonRow, Text, and
 * the shared ConsentBannerView / InstallBannerView —
 * design-system `main` src/pages/eciperay/LandingPage.tsx) live
 * at internal DS paths and only the DS page itself may compose
 * them. Each is genuinely reused across many DS pages, so per
 * the issue's step 2 they stay behind the DS page export. So
 * this host copy delegates to the DS-exported LandingPage view,
 * passing every prop straight through, and re-exports the prop
 * types host modules consume. Behavior is exactly the DS
 * page's. The full inlined copy can replace this delegation
 * unchanged once the DS exports the widgets from the package
 * root and this host bumps @spudly/ui.
 */
export function LandingPage(props: LandingPageProps) {
  return <LandingPageView {...props} />;
}
