import {
  MealPlanDetailPage as MealPlanDetailPageView,
  type MealPlanDetailPageProps,
} from '@spudly/ui';

// Every DS page type the package root exports is re-exported here so the host
// modules that consume them — web's MealPlanDetailPage route page, native's
// MealPlanDetailScreen and MealPlanDetailView, the page's dedicated test, the
// story fixtures, and the stories — take them from @eciperay/client instead of
// @spudly/ui directly.
// Two DS source types are NOT package root exports in the pinned @spudly/ui —
// MealPlanDetailPageEntryMember and MealPlanDetailPageWeeklyTotalsRow — so host
// modules that need those shapes take them from the exported props (e.g.

// MealPlanDetailPageEntry['members'] or
// MealPlanDetailPageWeeklyTotals['totals']); no new type names are invented for
// them here.
export type {
  MealPlanDetailPageDay,
  MealPlanDetailPageEntry,
  MealPlanDetailPageMonthView,
  MealPlanDetailPageMoveTrigger,
  MealPlanDetailPageNutritionGoals,
  MealPlanDetailPagePicker,
  MealPlanDetailPagePickerOption,
  MealPlanDetailPageProps,
  MealPlanDetailPageUndoNotice,
  MealPlanDetailPageWeekView,
  MealPlanDetailPageWeeklyTotals,
} from '@spudly/ui';

/**
 * MealPlanDetailPage (#1012, DS #1137 migration): a meal plan's detail view —
 * its title, notes, and date range, the nutrition summary line and the
 * "Nutrition goals" section (goal rows, or the set-goals hint with its link),
 * the optional weekly-totals band (#414), the Shopping list / Edit action row,
 * the flat entry list (an unavailable entry disabled with its "(unavailable)"
 * suffix), the week / day / month views over the same entries, the
 * inline-editing affordances (#646: steppers, delete actions, day add actions,
 * the editing-error slot), the entry and move pickers (#1062), the undo notice
 */
/**
 * (#1016), and the loading skeleton (#278) the hosts mount before the plan
 * query resolves.
 *
 * This is the page's ONLY host module (Stephen, 2026-12-09: one host copy per
 * migrated page) — it lives in @eciperay/client (the shared package both hosts
 * already depend on), with its fixtures, stories, and test beside it, once.
 */
/**
 * There is no second copy in either host package: web's MealPlanDetailPage
 * route page, native's MealPlanDetailScreen, and native's MealPlanDetailView
 * all render this module imported from @eciperay/client instead of importing
 * the page from @spudly/ui directly.
 * The hosts keep their plan queries, inline-editing state and mutations,
 * drag-and-drop bindings, and navigation; the server does not consume it.
 */
/**
 * This host page follows the repo's established pattern for DS pages whose
 * widgets are not package exports (see FeedbackPage, #1000,
 * MealCookingModePage, #1009, MealDetailPage, #1010, and MealFormPage, #1011):
 * @spudly/ui exports pages only from its root, and the DS MealPlanDetailPage
 * composes DS views and widgets at internal DS paths, none a package root
 * export in the published @spudly/ui this host pins, each genuinely reused
 * across many DS pages, so per the issue's step 2 they stay behind the DS page
 * export:
 */
/**
 * - BigFooterShell (+ BigFooterData type) — widgets/content/BigFooter - Button,
 * ButtonRow — widgets/actions - TextLink — widgets/actions/TextLink -
 * DetailRow, DragHandleView — views/eciperay - Badge, ListItem, Text —
 * widgets/data - WeekDayColumn (+ WEEK_DAY_ENTRY_LIMIT) —
 * widgets/data/WeekDayColumn - BottomSheet, MealPlanPickerPanel,
 * MealPlanMoveTrigger — widgets/overlays - TextSkeleton, Alert, Snackbar —
 * widgets/feedback - NumberStepper — widgets/form/NumberStepper - Col, Row,
 * ScreenContainer — widgets/layout - SectionCard — widgets/content/SectionCard
 */
/**
 * - LoadingScope — contexts/LoadingScope - Tokens — tokens/index So this host
 * copy delegates to the DS-exported MealPlanDetailPage view, passing every prop
 * straight through, and re-exports the prop types host modules consume.
 * Behavior is exactly the DS page's — including its state-union loading
 * contract, which both hosts' screens rely on.
 * The full inlined copy can replace this delegation unchanged once the DS
 * exports the widgets from the package root and this host bumps @spudly/ui.
 */
export function MealPlanDetailPage(props: MealPlanDetailPageProps) {
  return <MealPlanDetailPageView {...props} />;
}
