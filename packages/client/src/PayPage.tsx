import {PayPage as PayPageView, type PayPageProps} from '@spudly/ui';

export type {PayPageProps, PayPageStatus} from '@spudly/ui';

/**
 * PayPage (#1015, DS #1137 migration): the checkout-completion page — the card
 * a payment provider integration lands on to open its checkout window —
 * rendering one of its five states (unconfigured, needs-transaction, opening,
 * closed, error) from the `status` union the host reports.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one host copy per
 * migrated page) — it lives in @eciperay/client (#1033, the shared package both
 * hosts already depend on), with its stories and test beside it, once.
 */
/**
 * Its only host consumer is web's PayPage route page, which renders this module
 * imported from @eciperay/client instead of importing the page from @spudly/ui
 * directly; there is no native screen for it.
 * Everything the DS audit leaves app-side stays in web's route page: the Paddle
 * provider session (initialization, the transaction parameter, the checkout
 * event handling), the reload retry, and the Lingui-localized home label the
 * host passes as `homeLabel`.
 */
/**
 * This host page follows the repo's established pattern for DS pages whose
 * widgets are not package exports (see FeedbackPage, #1000, and MealsHubPage,
 * #1014): @spudly/ui exports pages only from its root, and the DS PayPage's
 * composed views and widgets (BigFooterShell, Button, Col, ScreenContainer,
 * SectionCard, Spinner, Text, and Alert — design-system `main`
 * src/pages/eciperay/PayPage.tsx) live at internal DS paths, as does the voice
 * object the page reads its copy from (useVoice); only the DS page itself may
 * compose them.
 */
/**
 * Each is genuinely reused across many DS pages, so per the issue's step 2 they
 * all stay behind the DS page export — no dependent view is consumed only by
 * this page, so none copies into the host.
 * So this host copy delegates to the DS-exported PayPage view, passing every
 * prop straight through, and re-exports `PayPageProps` and `PayPageStatus`, the
 * types host modules consume.
 * Behavior is exactly the DS page's.
 */
/**
 * The full inlined copy can replace this delegation unchanged once the DS
 * exports the widgets from the package root and this host bumps @spudly/ui.
 */
export function PayPage(props: PayPageProps) {
  return <PayPageView {...props} />;
}
