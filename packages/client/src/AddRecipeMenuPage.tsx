/* eslint-disable test-colocation/exact-base-name -- this file is the directory's first source file, so the rule reports the AppShellPage.banners.stories.tsx companion here; that split stories file carries its own disable with the rationale (#858 tranche 13) */
import {
  AddRecipeMenuPage as AddRecipeMenuPageView,
  type AddRecipeMenuPageProps,
} from '@spudly/ui';

export type {AddRecipeMenuPageOption, AddRecipeMenuPageProps} from '@spudly/ui';

/**
 * AddRecipeMenuPage (#992, DS #1137 migration): the add-recipe menu.
 * This is the page's ONLY host module (Stephen, 2026-12-09: one host
 * copy per migrated page) — it lives in @eciperay/client (#1033, the
 * shared package both hosts already depend on), with its fixtures,
 * stories, and test beside it, once. There is no second copy in
 * either host package: web's AddPage and native's AddScreen both
 * import this module from @eciperay/client instead of importing the
 * page from @spudly/ui directly.
 *
 * Fix round (CI on 99e30842): the first host copy inlined the DS
 * page's source and imported its widgets — BigFooterShell,
 * OptionCard, ScreenContainer, and Text — from '@spudly/ui'. Those
 * widgets are NOT package exports: @spudly/ui (17.0.0, and DS
 * `main` alike) exports pages only from its root; the widgets live
 * at internal DS paths (src/widgets/content/BigFooter.tsx,
 * src/widgets/content/OptionCard.tsx,
 * src/widgets/layout/ScreenContainer.tsx, src/widgets/data/Text.tsx)
 * and only the DS page itself may compose them. Typecheck failed
 * with TS2305 on all four names, and the page tests failed with
 * them.
 *
 * So this host page follows the repo's established host pattern for
 * every other DS page (TagsPage, ConsentPreferencesPage, …): it
 * delegates to the DS-exported AddRecipeMenuPage view, passing the
 * host-composed options and footer straight through. Behavior is
 * exactly the DS page's — the title renders from the voice object
 * and each option renders as a link carrying its href (#248). The
 * interim delegation stays until @spudly/ui 17.1.0 ships the widget
 * exports (DS #1150); the full inlined copy can then replace this
 * delegation unchanged, in this same single host module, once this
 * host bumps @spudly/ui.
 */
export function AddRecipeMenuPage(props: AddRecipeMenuPageProps) {
  return <AddRecipeMenuPageView {...props} />;
}
