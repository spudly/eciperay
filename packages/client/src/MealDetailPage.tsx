import {
  MealDetailPage as MealDetailPageView,
  type MealDetailPageProps,
} from '@spudly/ui';

// Every DS page type is re-exported here so the host modules
// that consume them — web's MealDetailPage route page, native's
// MealDetailScreen, the page's dedicated test, the story
// fixtures, and the stories — take them from @eciperay/client
// instead of @spudly/ui directly.
export type {
  MealDetailPageMember,
  MealDetailPageProps,
} from '@spudly/ui';

/**
 * MealDetailPage (#1010, DS #1137 migration): a meal's detail
 * view — its title, notes, and nutrition summary line, the
 * Cook meal / Edit action row, the member-recipe rows (an
 * unavailable member's row disabled with its "(unavailable)"
 * suffix), the direct-ingredients section, and the loading
 * skeleton (#874) the hosts mount before the meal query
 * resolves.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's MealDetailPage
 * route page and native's MealDetailScreen both render this
 * module imported from @eciperay/client instead of importing
 * the page from @spudly/ui directly. The hosts keep their data
 * fetching, nutrition formatting, and navigation; the server
 * does not consume it.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * FeedbackPage, #1000, and MealCookingModePage, #1009):
 * @spudly/ui exports pages only from its root, and the DS
 * MealDetailPage composes no DS views and no other page — only
 * DS widgets and context at internal DS paths, none a package
 * root export in the published @spudly/ui this host pins
 * (BigFooterShell, TextSkeleton, Button, ButtonRow, ListItem,
 * MarkableRow, Col, ScreenContainer, SectionCard, Text — the
 * LoadingScope context is root-exported in DS `main`, which
 * changes nothing, as the page body stays in the DS). Each is
 * genuinely reused across many DS pages, so per the issue's
 * step 2 they stay behind the DS page export. So this host
 * copy delegates to the DS-exported MealDetailPage view,
 * passing every prop straight through, and re-exports the prop
 * types host modules consume. Behavior is exactly the DS
 * page's — including its loading contract, which web's
 * MealCookingModePage route documents and relies on. The full
 * inlined copy can replace this delegation unchanged once the
 * DS exports the widgets from the package root and this host
 * bumps @spudly/ui.
 */
export function MealDetailPage(props: MealDetailPageProps) {
  return <MealDetailPageView {...props} />;
}
