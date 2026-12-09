import {
  AddRecipeMenuPage as AddRecipeMenuPageView,
  type AddRecipeMenuPageOption,
  type AddRecipeMenuPageProps,
} from '@spudly/ui';

export type {AddRecipeMenuPageOption, AddRecipeMenuPageProps};

/**
 * AddRecipeMenuPage (#992, DS #1137 migration): the add-recipe menu,
 * hosted locally so AddScreen renders this host module instead of
 * importing the page from @spudly/ui directly.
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
 * and each option renders as a link carrying its href (#248); on
 * native a link press opens the href through Linking, which the
 * navigation container's linking config routes to the target
 * screen. The full inlined copy can replace this delegation
 * unchanged once the DS exports the widgets from the package root
 * and this host bumps @spudly/ui.
 */
export function AddRecipeMenuPage(props: AddRecipeMenuPageProps) {
  return <AddRecipeMenuPageView {...props} />;
}
