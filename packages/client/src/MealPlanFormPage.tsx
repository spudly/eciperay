import {
  MealPlanFormPage as MealPlanFormPageView,
  type MealPlanFormPageProps,
} from '@spudly/ui';

// Every DS page type the package root exports is re-exported
// here so the host modules that consume them — web's
// MealPlanEditPage route page, native's MealPlanEditScreen,
// the page's dedicated test, the story fixtures, and the
// stories — take them from @eciperay/client instead of
// @spudly/ui directly. Both DS page types are package root
// exports in the pinned @spudly/ui (MealPlanFormPageProps and
// MealPlanFormPageEntryOption), so no host module needs to
// derive a shape from the props and no new type name is
// invented here.
export type {
  MealPlanFormPageEntryOption,
  MealPlanFormPageProps,
} from '@spudly/ui';

/**
 * MealPlanFormPage (#1013, DS #1137 migration): the meal plan
 * form's view layer — controlled title / notes fields, the
 * plan's start / end date fields (raw "YYYY-MM-DD" strings the
 * hosts edit), the entry search autocomplete (host-run
 * server-side search over meals and recipes in one list; the
 * search text, results, in-flight flag, and search error cross
 * in as props, and each result carries its host-composed
 * selection key and kind, with the "Meal · " / "Recipe · "
 * label prefix composed in the DS page), the selected entries
 * as a removable list with a quantity stepper per entry (plus
 * servings-to-cook and servings-to-eat steppers for recipes,
 * #659) and an optional per-entry day field (#673, rendered
 * only when the host supplies `onDayChange`), the save-error
 * slot, the Save plan submit rule (a title plus at least one
 * selected entry, never while saving), the details-only mode
 * (#646 tranche 1: a host that omits the entry props gets
 * title, notes, and dates alone, whose submit rule is the
 * title alone), and the loading skeleton (#874) the hosts
 * mount before the plan they edit resolves.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one
 * host copy per migrated page) — it lives in @eciperay/client
 * (the shared package both hosts already depend on), with its
 * fixtures, stories, and test beside it, once. There is no
 * second copy in either host package: web's MealPlanEditPage
 * route page and native's MealPlanEditScreen both render this
 * module imported from @eciperay/client instead of importing
 * the page from @spudly/ui directly. The hosts keep their plan
 * queries, form state, entry search, and save mutations; the
 * server does not consume it.
 *
 * This host page follows the repo's established pattern for DS
 * pages whose widgets are not package exports (see
 * FeedbackPage, #1000, MealCookingModePage, #1009,
 * MealDetailPage, #1010, MealFormPage, #1011, and
 * MealPlanDetailPage, #1012): @spudly/ui exports pages only
 * from its root, and the DS MealPlanFormPage composes no DS
 * views and no other page — only DS widgets and context at
 * internal DS paths, none a package root export in the
 * published @spudly/ui this host pins, each genuinely reused
 * across many DS pages, so per the issue's step 2 they stay
 * behind the DS page export:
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
 * - TextAreaField — widgets/form/TextAreaField
 * - TextField — widgets/form/TextField
 * - useLoadingScope — contexts/LoadingScope
 * So this host copy delegates to the DS-exported
 * MealPlanFormPage view, passing every prop straight through,
 * and re-exports the prop types host modules consume. Behavior
 * is exactly the DS page's — including its details-only mode
 * and loading contract, which both hosts' screens rely on.
 * The full inlined copy can replace this delegation unchanged
 * once the DS exports the widgets from the package root and
 * this host bumps @spudly/ui.
 */
export function MealPlanFormPage(props: MealPlanFormPageProps) {
  return <MealPlanFormPageView {...props} />;
}
