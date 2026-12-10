import {
  ConsentPreferencesPage as ConsentPreferencesPageView,
  type ConsentPreferencesPageProps,
} from '@spudly/ui';

export type {ConsentPreferencesPageProps} from '@spudly/ui';

/**
 * ConsentPreferencesPage (#996, DS #1137 migration): the standalone
 * privacy-choices page — the recorded analytics-consent choice with
 * its accept / decline / withdraw actions.
 * This is the page's ONLY host module (Stephen, 2026-12-09: one host
 * copy per migrated page) — it lives in @eciperay/client (#1033, the
 * shared package both hosts already depend on), with its fixtures,
 * stories, and test beside it, once. The consent surface is web-only
 * (the route is `/privacy/consent`, rendered by web's
 * ConsentPreferencesHost, which imports this module from
 * @eciperay/client); the native app has no consent route or screen.
 *
 * This host page follows the repo's established pattern for every
 * other DS page (TagsPage, AddRecipeMenuPage #992,
 * AdminDataQualityPage #993, AiSessionPage #994): it delegates to
 * the DS-exported ConsentPreferencesPage view, passing the
 * host-composed current choice, the three intent callbacks, and
 * the host's description/hint copy straight through. A full
 * inlined copy is not possible yet: @spudly/ui (17.0.0, and DS
 * `main` alike) exports pages only from its root, and the widgets
 * this page composes — BigFooterShell, Button, ButtonRow, Col,
 * ScreenContainer, SectionCard, Text, and TextSkeleton (DS `main`
 * src/pages/eciperay/ConsentPreferencesPage.tsx) — live at
 * internal DS paths and are not package exports, so only the DS
 * page itself may compose them. Behavior is exactly the DS
 * page's — its copy renders from the voice object, with the
 * caller's description/hint winning over the voice defaults. The
 * published @spudly/ui 17.0.0 surface carries every prop this
 * delegation uses (verified against its shipped
 * ConsentPreferencesPage.d.ts, including the `loading` skeleton
 * state), so no DS-main-only props are trimmed. Only
 * ConsentPreferencesPageProps is re-exported here — the type host
 * modules consume (the component's own props); the remaining DS
 * type (ConsentPreferencesPageChoice) has no host consumer and
 * stays importable from @spudly/ui directly. The full inlined
 * copy can replace this delegation unchanged once the DS exports
 * the widgets from the package root and this host bumps
 * @spudly/ui.
 */
export function ConsentPreferencesPage(props: ConsentPreferencesPageProps) {
  return <ConsentPreferencesPageView {...props} />;
}
