import {
  MealFormPage as MealFormPageView,
  type MealFormPageProps,
} from '@spudly/ui';

// Every DS page type the package root exports is re-exported
// here so the host modules that consume them — web's
// MealEditPage route page, native's MealEditScreen, the page's
// dedicated test, the story fixtures, and the stories — take
// them from @eciperay/client instead of @spudly/ui directly.
// The DS page's ingredient entry type (MealFormPageIngredient
// in the DS source) is NOT a package root export in the pinned
// @spudly/ui — only MealFormPageProps and
// MealFormPageRecipeOption are — so host modules that need the
// entry shape take it from MealFormPageProps['ingredients']
// (or the host's own MealFormIngredient, which mirrors it);
// no new type name is invented for it here.
export type {
  MealFormPageProps,
  MealFormPageRecipeOption,
} from '@spudly/ui';

/**
 * MealFormPage (#1011, DS #1137 migration): the meal form's
 * view layer — controlled title / notes fields, the recipe
 * search autocomplete (host-run server-side search; results,
 * the in-flight flag, and any search error cross in as props),
 * the selected recipes as a removable list with per-recipe
 * servings-to-cook and servings-to-eat steppers, the opt-in
 * direct-ingredients section (#440, rendered only when the
 * host passes both ingredient callbacks), the save-error slot,
 * the Save meal submit rule (a title plus a selected recipe
 * or a named direct ingredient, never while saving), and the
 * loading skeleton (#874) the hosts mount before the meal
 * they edit resolves.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's MealEditPage route
 * page and native's MealEditScreen both render this module
 * imported from @eciperay/client instead of importing the page
 * from @spudly/ui directly. The hosts keep their form state,
 * validation, meal queries, and save mutations; the server
 * does not consume it.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * FeedbackPage, #1000, MealCookingModePage, #1009, and
 * MealDetailPage, #1010): @spudly/ui exports pages only from
 * its root, and the DS MealFormPage composes no DS views and
 * no other page — only DS widgets and context at internal DS
 * paths, none a package root export in the published
 * @spudly/ui this host pins, each genuinely reused across
 * many DS pages, so per the issue's step 2 they stay behind
 * the DS page export:
 * - BigFooterShell (+ BigFooterData type) — widgets/content/BigFooter
 * - Alert — widgets/feedback/Alert
 * - BoxSkeleton — widgets/feedback/BoxSkeleton
 * - TextSkeleton (+ SIZABLE_TEXT_LINE_BOX) — widgets/feedback/TextSkeleton
 * - Center — widgets/layout/Center
 * - AutocompletePicker — widgets/form/AutocompletePicker
 * - Button — widgets/actions/Button
 * - FormHeading — widgets/content/FormHeading
 * - Col — widgets/layout/Col
 * - FormScreenLayout — widgets/layout/FormScreenLayout
 * - LabeledGroup — widgets/form/LabeledGroup
 * - NumberStepper — widgets/form/NumberStepper
 * - Text — widgets/data/Text
 * - TextAreaField — widgets/form/TextAreaField
 * - TextField — widgets/form/TextField
 * - useLoadingScope — contexts/LoadingScope (this one is
 *   root-exported in DS `main`, which changes nothing, as the
 *   page body stays in the DS)
 * So this host copy delegates to the DS-exported MealFormPage
 * view, passing every prop straight through, and re-exports
 * the prop types host modules consume. Behavior is exactly
 * the DS page's — including its submit rule and loading
 * contract. The full inlined copy can replace this delegation
 * unchanged once the DS exports the widgets from the package
 * root and this host bumps @spudly/ui.
 */
export function MealFormPage(props: MealFormPageProps) {
  return <MealFormPageView {...props} />;
}
