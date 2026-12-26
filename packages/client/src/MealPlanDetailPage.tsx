/* eslint-disable max-lines -- single cohesive page component (week view, day detail, and nutrition sections driven by one plan state); splitting it would scatter one page across files (#902 T4) */
import {Fragment, useState, type FC, type ReactNode} from 'react';
import {useWindowDimensions} from 'react-native';
import {Alert} from '@spudly/ui/widgets/feedback/Alert';
import {Badge} from '@spudly/ui/widgets/data/Badge';
import {BottomSheet} from '@spudly/ui/widgets/overlays/BottomSheet';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {ButtonRow} from '@spudly/ui/widgets/actions/ButtonRow';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {ListItem} from '@spudly/ui/widgets/data/ListItem';
import {MealPlanMoveTrigger, MealPlanPickerPanel} from '@spudly/ui/widgets/overlays/MealPlanPickerPanel';
import {NumberStepper} from '@spudly/ui/widgets/form/NumberStepper';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {SectionCard} from '@spudly/ui/widgets/content/SectionCard';
import {Snackbar} from '@spudly/ui/widgets/feedback/Snackbar';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextLink} from '@spudly/ui/widgets/actions/TextLink';
import {TextSkeleton} from '@spudly/ui/widgets/feedback/TextSkeleton';
import {WEEK_DAY_ENTRY_LIMIT, WeekDayColumn, WeekDayColumns} from '@spudly/ui/widgets/data/WeekDayColumn';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';
import type {MealPlanPickerOption, MealPlanPickerPanelProps} from '@spudly/ui/widgets/overlays/MealPlanPickerPanel';
import {tokens} from '@spudly/ui/tokens/tokens';

import {DetailRow} from './DetailRow.js';
import {DragHandleView} from './DragHandleView.js';

/**
 * MealPlanDetailPage (#1012, DS #1137 migration): a meal plan's detail view and
 * its ONLY host module (Stephen, 2026-12-09: one host copy per migrated page) —
 * the full implementation is copied from the DS page source into
 * @eciperay/client (host-copy tranche 1) so the DS original can be deleted (the
 * migration's step 5) and page changes no longer wait on a DS release. The
 * hosts keep their plan queries, inline-editing state and mutations, and
 * navigation.
 */

/**
 * MealPlanDetailPage (#49): Eciperay's meal plan detail screen as a controlled
 * @spudly/ui page component, following the RecipesPage pilot and MealPlansPage.
 * The app keeps all state and business logic — the plan query, mutations,
 * navigation — and drives this view entirely through props: a plan view-model
 * in, destinations and callbacks out. Nothing here imports an app package or
 * fetches anything.
 */
/**
 * Placement: page components live in src/pages and are exported from the
 * package root (#298) — pages are the package's only exports.
 *
 * The screen inventory this mirrors (MealPlanDetailView in spudly/eciperay
 * packages/app), in render order: the plan title, its notes, its date range, a
 * nutrition summary line, the "Nutrition goals" section, the optional
 * weekly-totals band
 */
/**
 * (#414, below), a Shopping list / Edit action row, and the "Entries" section —
 * a flat list of entry rows, NOT the week grid the #44 demo story imagined (the
 * real plan has no day/week structure; MealPlansPage's header records the same
 * finding for the list). Every other plan action lives elsewhere, so it is not
 * in this contract: adding and removing entries happens on the plan form
 * screen, deleting a plan is the list row's action, and cooking a meal is the
 * meal detail
 */
/**
 * Screen's. The form screen (MealPlanForm) is a form, not a page view, and
 * stays app-side — out of #49's scope. The actions this screen actually has are
 * the two buttons and the entry rows, plus the goals section's set-goals link —
 * and every one of them navigates, so under #248's navigation rule every one
 * crosses as an href (see the entry contract below).
 *
 * States: the app screen renders a full-screen loading gate
 */
/**
 * While the plan loads, and — deliberately mirrored here, as in
 * RecipeDetailPage — it has no distinct not-found or error UI: a missing plan
 * stays on the gate. So the props are a union: `{ state: "loading" }` renders
 * the skeleton shell (#278, tranche 4 — the gate's composition mirrors the
 * ready layout: title and meta bones, the goals section as a loading
 * SectionCard, the action row's Buttons as inert skeletons inside the loading
 * scope, and the Entries section holding
 */
/**
 * Exactly 3 dummy ListItems in their loading state), and `{ state: "ready", ...
 * }` renders the detail. If the app grows a not-found state, the union grows a
 * member.
 *
 * The boundary is pre-composed strings, as in the sibling pages: the app's
 * formatters (its nutrition summary, its quantity lines with their
 * pluralization) stay app-side and their output crosses as strings — each
 * entry's `subtitle`, the plan's
 */
/**
 * `nutritionLabel`, each goal row's `valueLabel`. The `dateRangeLabel` is
 * composed by joining the plan's two date strings with " – ", exactly as the
 * app view renders them today (raw ISO dates; the detail screen does not
 * reformat them, and neither does this view).
 *
 * The goals section's visibility is explicitly controllable (#78): the original
 * contract keyed the section on goal
 */
/**
 * Progress or a nutrition summary, but the old app view keyed it on the raw
 * nutrition object, so a plan whose nutrition is present-but-unavailable (no
 * summary from the formatter) with no goal progress rendered the set-goals hint
 * card there and nothing here. `goalsSectionVisibility` ("auto" | "shown" |
 * "hidden", default "auto") lets the app reproduce that case — and suppress the
 * section — without a render-slot hack.
 */
/**
 * The weekly-totals band (#414) is likewise view-modeled data: eciperay
 * computes the plan's weekly nutrition totals and per-day averages from
 * servings eaten (averages over the days that have entries) and passes both as
 * pre-labelled `{ label, valueLabel }` rows in `weeklyTotals` — the numbers and
 * their formatting stay app-side; the band owns only the presentation. It
 * renders as its own "Weekly totals" section beside the goals section, pairing
 * each field's weekly-total
 */
/**
 * Row with its daily-average row (the rows pair by matching `label`; an average
 * with no matching total still renders, after the paired fields). The band is
 * optional and backwards-compatible: it renders only when the prop is present
 * with at least one row, and the page renders exactly as before when it is
 * omitted, null, or empty.
 *
 * The nutrition-goals section is view-modeled, NOT slotted —
 */
/**
 * The cook-log audit, applied before the fact: the app's goal progress view is
 * a pure function of its data (per-field actual/goal/band progress, the plan
 * total, a set-goals link). It holds no state, runs no query or mutation, and
 * its one interaction is a navigation, so it crosses the boundary as data plus
 * a destination (`nutritionGoals` + `goalsHref`). A render slot exists for
 * content that cannot be view-modeled without leaking business logic into props
 * (RecipesPage's
 */
/**
 * Cook-log form); nothing on this screen qualifies, so — as in MealPlansPage —
 * the contract pins the absence of a slot, and a future app change that puts
 * app-rendered content inside this view adds one consciously.
 *
 * Entries come in two kinds with two different destinations: a meal entry opens
 * the meal detail, a recipe entry opens the recipe detail. Each entry therefore
 * carries its own `id` (the
 */
/**
 * Row key), the `targetId` its destination was composed from, and the `href`
 * itself — the host routes by `kind` when composing it, so the view needs no
 * per-kind press callbacks (#248: the rows navigate, so they are links). A plan
 * may contain the same recipe twice, so the target cannot double as the key. A
 * recipe entry whose access was lost renders its "(unavailable)" suffix and
 * does not render as a link, mirroring the app's disabled row; meal entries are
 * never
 */
/**
 * Unavailable. An entry-less plan renders the bare "Entries" section, as the
 * app does — there is no empty message on this screen, unlike the list pages'
 * empty states.
 *
 * One deliberate treatment difference from the app view, as in MealPlansPage:
 * entry titles take Text's theme-aware foreground instead of the app's fixed
 * gray10, which is unreadable on a dark theme's card surface; page components
 * stay theme-correct
 */
/**
 * Even where the app screen they port is light-only today.
 *
 * No lineHeight is set anywhere in this file (the #162 rule).
 *
 * Inline editing + day view (eciperay #646, tranche 1): the page gains OPTIONAL
 * editing props. When the host passes no editing handlers, rendering is exactly
 * the read-only page above. When it passes them, day sections gain "Add meal"
 * /
 */
/**
 * "Add recipe" actions, meal entries gain "Add recipe" and "Delete meal",
 * recipe entries and meal members gain servings steppers (the DS NumberStepper)
 * and delete actions, and meal entries render their members so their servings
 * can be edited in place. Meal-member edits change the SHARED meal (every plan
 * using it) — the host labels that through the entry's `sharedMealNote`,
 * rendered above the member list. The day view (`focusedDayId` +
 * `onFocusedDayChange`) renders one day
 */
/**
 * With previous/next navigation; it is also the phone presentation, where the
 * week view collapses to one day at a time. All mutations stay host-side: the
 * page reports intents through the callbacks and renders the values it is
 * given.
 *
 * Month view (eciperay #646, tranche 3 — DS #954): the month view is a 7-column
 * week-row grid supplied as a `monthView` data prop — a label plus ordered
 * weeks of day cells whose
 */
/**
 * Days reuse the week view's day/entry model, so the host builds one day model
 * for both views. Each cell mirrors the week column's treatment: at most
 * WEEK_DAY_ENTRY_LIMIT entry titles plus a "+N more" line, and the same
 * droppable-slot state props (`isDropTarget` / `isDropActive`) so tranche-4
 * drag-and-drop works against it. Selecting a day routes through the existing
 * `onFocusedDayChange`, landing in the existing day view. Month navigation is
 * host-owned: the host
 */
/**
 * Supplies the month model and an `onMonthChange` callback — the DS never
 * computes dates. The month grid is a desktop/tablet surface: below the tablet
 * breakpoint the page's internal day view takes over, as with the week grid.
 *
 * Week grid (eciperay #646, tranche 2 — DS #941): the week view is a fixed
 * 7-column no-wrap grid (WeekDayColumns). Each day column renders at most
 * WEEK_DAY_ENTRY_LIMIT entries plus a
 */
/**
 * "+N more" line (DS-fixed limit, decision A); the day view renders every
 * entry. Day columns are droppable slots: the day model carries `isDropTarget`
 * / `isDropActive` state props and the column renders the outline/highlight —
 * no drag library crosses into the DS (decision A). Breakpoint ownership is the
 * page's (decision B, against the plan's lean): below
 * MEAL_PLAN_TABLET_BREAKPOINT the page switches internally to the day view —
 * the host's focused day when it
 */
/**
 * Supplies one, otherwise an internally tracked day starting at the first — and
 * day navigation reports through `onFocusedDayChange` when the host supplies
 * it, else updates the internal day.
 *
 * Undo snackbar (eciperay #777 — DS #1016): the page gains an OPTIONAL
 * `undoNotice` prop. When the host supplies a notice, the page renders the DS's
 * internal Snackbar widget itself at
 */
/**
 * The bottom of the page, driven by the notice's message and action label and
 * the page's `onUndo` / `onDismiss` callbacks. The host keeps the undo state
 * and logic — it sets the notice when an undoable edit lands, clears it when
 * the callbacks fire or its own auto-dismiss timer expires (the Snackbar runs
 * no timer), and performs the restore in `onUndo`. The Snackbar stays an
 * internal widget: it is NOT exported from the package root and the host never
 * composes
 */
/**
 * It. Omit the notice (or pass null) and the page renders exactly as before.
 *
 * Entry / move picker panels (eciperay #811 — DS #1062): the page gains
 * OPTIONAL `entryPicker` and `movePicker` props. When the host supplies one,
 * the page renders the DS's internal MealPlanPickerPanel widget itself at the
 * bottom of the page, driven by the picker view-model's title, options,
 */
/**
 * Selection, search state, and copy, and the picker's `onSelect` / `onClose`
 * callbacks. The host keeps the picker state and logic — it opens a picker by
 * supplying the prop (typically from the existing add-entry callbacks or the
 * move trigger below), runs its own search and feeds results back through
 * `options`, performs the add / move in `onSelect`, and clears the prop on
 * select or close. The page also renders the "Move to day…" trigger itself
 * when
 */
/**
 * The host supplies `moveTrigger`: the internal MealPlanMoveTrigger in the
 * Entries section, whose press the host answers by supplying `movePicker`. The
 * panel and the trigger stay internal widgets: they are NOT exported from the
 * package root and the host never composes them. Omit the props (or pass null)
 * and the page renders exactly as before.
 *
 * Drag-and-drop render props (eciperay #646, tranche 4 — DS
 */
/**
 * #965): the page gains four OPTIONAL render props mirroring the #926 precedent
 * in RecipeIngredientListView. The DS owns the drag-handle visual — the
 * `DragHandleView` grip — and hosts keep drag behavior only:
 * `renderEntryDragHandle` and `renderMemberDragHandle` receive the DS-rendered
 * grip to wrap in the host's drag activator, while `renderDayDropTarget` and
 * `renderEntryDropTarget` receive the rendered day column / entry to wrap in
 * the host's
 */
/**
 * Droppable activator. No drag library crosses into the DS. Entry-level drop
 * state mirrors the day fields: an entry carries `isDropTarget` /
 * `isDropActive`, rendered as the entry's drop outline / highlight, exactly as
 * a day's fields render on its column. When the host supplies none of the
 * render props, rendering is exactly as before — no grip renders by default on
 * this page.
 */
/**
 * Compact entry layout (#1122): an entry renders as one compact bordered unit.
 * Its drag handle sits inline at the left of its title row (the #1121 row
 * composition above), and its editing controls compose horizontally instead of
 * stacking: the quantity stepper (recipes only, inline layout, short "Qty"
 * label, full accessible names) shares one wrapping row with the servings pill.
 * Servings follow the RecipeDetailPage pattern (Stephen's #1133 review,
 */
/**
 * 2026-12-09 — superseding this tranche's original inline cook/eat steppers): a
 * pressable pill that opens a bottom sheet holding the servings fields,
 * implemented once in `MealPlanServingsPill` below for entries and members
 * alike. Servings segments never appear in a subtitle — the host composes
 * subtitles that spell out "Servings to cook: N · Servings to eat: N", and the
 * #1125 subtitle filter removes them, so each number appears once, on
 */
/**
 * The pill and in its sheet, never as plain text.
 *
 * Draggable-entry treatment (#1121): every entry the page renders in full (flat
 * list, week grid, day view) carries a resting-state border in the DS border
 * token, card-like, so a draggable meal or recipe reads as a thing you can pick
 * up at rest; a meal member that carries a drag handle gets the same bordered
 * treatment. The drop-target (dashed) and
 */
/**
 * Drop-active (primary over the highlight) treatments stay visually distinct
 * from that resting border. Month-view cells render real entries instead of
 * bare titles: each month entry carries the same resting border, renders its
 * drag grip through `renderEntryDragHandle` when the host supplies it, and is
 * wrapped through `renderEntryDropTarget` when the host supplies it, so entries
 * can be dragged between days in the calendar view
 */
/**
 * Itself (the host wiring that makes the drag move an entry lives in the
 * companion eciperay issue).
 *
 * Entry shapes (Stephen's #1125 review, 2026-12-09): a recipe entry renders as
 * a draggable PILL — a bordered row at the xl radius, pill-shaped at its
 * single-line resting height (a full radius on a taller, stepper- bearing box
 * would render as a giant capsule, so the
 */
/**
 * Pill radius is the xl step, and month entries — always single-line — keep the
 * full radius) — and a meal entry renders as a similar container in a different
 * resting background (the primary subtle tint) with a card radius, holding its
 * member recipes as pills stacked vertically inside it. Entry and member titles
 * carry NO kind prefix ("Meal · " / "Recipe · "): the shape and container say
 * the kind, the title is the title alone, truncated to a single line. The drag
 */
/**
 * Grip sits in a vertically centered row with the title, so the handle aligns
 * with the title line for meals and recipes alike. Subtitles lose the segments
 * Stephen struck: a meal shows neither its quantity nor its recipe count, and a
 * recipe shows no servings segment — the remaining segments (nutrition) still
 * render. A meal renders no quantity stepper either; quantity editing is
 * recipe-only.
 */
/**
 * De-styled for #119: the page renders no layout primitives and sets no styling
 * props. The loading state is the skeleton composition described above, the
 * entry rows are the generic ListItem widget in its link form (the page
 * supplies the entry's href, the unavailable suffix, and the disabled flag as
 * content), the goal rows are DetailRow views, the plan title takes Text's
 * `title` variant, the meta lines take its `hint` variant, and the page's
 * blocks stack in a Col at gap xxl, which
 */
/** Owns every section separation. */

/**
 * One entry row's view-model. The app formats `subtitle` (its meta line —
 * quantity · member count or servings · nutrition); the view only renders it.
 */
export type MealPlanDetailPageEntry = {
  /** The entry's own id (the row key). */
  id: string;
  kind: 'meal' | 'recipe';
  /**
   * The meal or recipe the row opens, by kind — the host composes the entry's
   * `href` from it. Distinct from `id`: a plan can hold the same recipe in two
   * entries.
   */
  targetId: string;
  /**
   * The entry's destination (#248's navigation rule: the row navigates, so it
   * is a link): the host composes it from `targetId`, routed by `kind`. The row
   * renders as a link carrying this href; an unavailable entry's row does not
   * render as a link.
   */
  href: string;
  title: string;
  subtitle?: string;
  /**
   * Recipe entries whose access was lost: the title gains its "(unavailable)"
   * suffix and the row does not press. Meal entries are never unavailable.
   */
  isUnavailable?: boolean;
  /**
   * The entry's quantity in the plan (eciperay #646, tranche 1): a number (not
   * part of the pre-composed subtitle) because the quantity stepper edits it
   * when the host passes the quantity handler. Recipe entries only in the
   * rendering: a meal renders no quantity (Stephen's #1125 review).
   */
  quantity?: number;
  /**
   * Recipe entries only: servings cooked for this plan entry; the servings
   * steppers render when these and the servings handler are present.
   */
  servingsToCook?: number;
  /** Recipe entries only: servings eaten from this plan entry. */
  servingsToEat?: number;
  /**
   * Meal entries only: the meal's recipe members, rendered under the meal's
   * row. Omit to render the meal as a single row exactly as before.
   */
  members?: MealPlanDetailPageEntryMember[];
  /**
   * Meal entries only: the host's label warning that editing this meal's
   * members edits the shared meal everywhere it is used (eciperay #646, open
   * question 1 — edit in place, clearly labeled). Rendered above the member
   * list when member editing is active.
   */
  sharedMealNote?: string;
  /**
   * Droppable-slot state (#965): the host's drag in progress can land on this
   * entry — the entry renders its drop-target outline, mirroring the day fields
   * on MealPlanDetailPageDay. State only; the drag itself stays host-side.
   */
  isDropTarget?: boolean;
  /**
   * Droppable-slot state (#965): a drag is currently over this entry — the
   * entry renders highlighted, mirroring the day fields.
   */
  isDropActive?: boolean;
};

/**
 * One member of a meal entry (eciperay #646, tranche 1): a recipe inside the
 * meal, rendered under the meal's row when the host supplies members. Servings
 * cross as numbers (not pre-composed strings) because the editing steppers edit
 * them; the subtitle stays pre-composed like the entry's.
 */
type MealPlanDetailPageEntryMember = {
  /**
   * The member's own id (the row key, host-composed — e.g. the client-side
   * entry key pattern `recipe:<id>`).
   */
  id: string;
  /**
   * The recipe the member opens, when the host routes member rows; omit `href`
   * to render the member as plain text.
   */
  targetId?: string;
  href?: string;
  title: string;
  subtitle?: string;
  /**
   * Servings of the member cooked for the meal; the member servings stepper
   * renders when this and the servings handler are both present.
   */
  servingsToCook?: number;
  /**
   * Servings of the member eaten; edited with `servingsToCook` through the same
   * handler.
   */
  servingsToEat?: number;
  isUnavailable?: boolean;
};

/**
 * One nutrition-goal progress row. The app composes `valueLabel` from the
 * field's numbers and band ("850 / 2,000 · On track") — the rounding and band
 * wording stay app-side.
 */
type MealPlanDetailPageGoalRow = {label: string; valueLabel: string};

/**
 * The "Nutrition goals" section's view-model: the per-field progress rows for
 * the goals the user has set.
 */
export type MealPlanDetailPageNutritionGoals = {
  rows: MealPlanDetailPageGoalRow[];
};

/**
 * One row of the weekly-totals band (#414). Same `{ label, valueLabel }`
 * convention as MealPlanDetailPageGoalRow: the app composes the formatted value
 * label (its rounding and units stay app-side); the band only renders it,
 * distinguishing the row kind through the label it composes ("Calories · Weekly
 * total" vs "Calories · Daily average").
 */
type MealPlanDetailPageWeeklyTotalsRow = {
  label: string;
  valueLabel: string;
};

/**
 * The weekly-totals band's view-model (#414): per nutrition field, the plan's
 * weekly-total row and its per-day-average row. The band pairs the rows per
 * field (matched by `label`, weekly total first), so both lists should carry
 * the same fields in the same order; a field present in only one list renders
 * only its own row.
 */
export type MealPlanDetailPageWeeklyTotals = {
  totals: MealPlanDetailPageWeeklyTotalsRow[];
  averages: MealPlanDetailPageWeeklyTotalsRow[];
};

/**
 * One day of the week view (#660): the host groups the plan's entries by day
 * and computes the day's totals from servings eaten (the #363/#414 model),
 * passing them as the same pre-labelled `{ label, valueLabel }` rows as the
 * weekly band, plus the day's satiety as its own pre-composed label. The page
 * renders exactly the days supplied — it invents no days and computes no
 * nutrition.
 */
export type MealPlanDetailPageDay = {
  /** The day's own id (the column key). */
  id: string;
  /** The day's heading, pre-composed by the host (e.g. "Monday"). */
  label: string;
  /** The day's date line, pre-composed; omit to hide it. */
  dateLabel?: string;
  /**
   * The day's entries, in plan order. An empty list renders the column with an
   * empty-state line — a supplied day always gets its column.
   */
  entries: MealPlanDetailPageEntry[];
  /**
   * The day's totals rows (calories, protein, carbs, fat, …), rendered below
   * the day's entries.
   */
  dailyTotals: MealPlanDetailPageWeeklyTotalsRow[];
  /**
   * The day's satiety score, pre-composed by the host (how it aggregates the
   * day's entries is the host's decision); omit to hide the satiety line.
   */
  satietyLabel?: string;
  /**
   * Droppable-slot state (#941): the host's drag in progress can land on this
   * day — the column renders its drop-target outline. State only; the drag
   * itself stays host-side.
   */
  isDropTarget?: boolean;
  /**
   * Droppable-slot state (#941): a drag is currently over this day — the column
   * renders highlighted.
   */
  isDropActive?: boolean;
};

/**
 * The tablet breakpoint for the week view (#941, decision B): at or above this
 * window width the page renders the fixed 7-column week grid; below it the page
 * switches INTERNALLY to the day view (one day, previous/next navigation),
 * whether or not the host drives `focusedDayId`.
 */
const MEAL_PLAN_TABLET_BREAKPOINT = 768;

/**
 * The page's fixed copy, hard-coded in the DS source and carried with the copy
 * (the MealDetailPage precedent): the section titles, the action labels, and
 * the loading rows' dummy title/subtitle.
 */
const pageCopy = {
  nutritionGoalsTitle: 'Nutrition goals',
  entriesTitle: 'Entries',
  entryTitle: 'Entry',
  entrySubtitle: 'Entry details',
  shoppingListLabel: 'Shopping list',
  editLabel: 'Edit',
  deleteLabel: 'Delete',
  addRecipeLabel: 'Add recipe',
  addMealLabel: 'Add meal',
  viewDayLabel: 'View day',
  noEntriesLabel: 'No entries',
  goalsHint: 'Set daily nutrition goals to compare this plan.',
  setGoalsLabel: 'Set nutrition goals',
  weeklyTotalsTitle: 'Weekly totals',
  previousDayLabel: 'Previous day',
  nextDayLabel: 'Next day',
  allDaysLabel: 'All days',
  previousMonthLabel: 'Previous month',
  nextMonthLabel: 'Next month',
};

/* v8 ignore start -- never fires: the LoadingScope renders the loading state's actions and rows inert (disabled, aria-hidden), so no press can reach this handler */
const inertNoop = () => {
  /* noop */
};
/* v8 ignore stop */

/** The week view's view-model (#660): the plan's days, pre-grouped by the host. */
export type MealPlanDetailPageWeekView = {days: MealPlanDetailPageDay[]};

/**
 * The month view's view-model (#954): the month's label plus its ordered weeks,
 * each week an ordered list of day cells in the week view's day model
 * (`MealPlanDetailPageDay`) — the host builds one day model for both views and
 * owns all date math: which days pad the first/last weeks, their labels, and
 * their entries. The page renders exactly the weeks and days supplied, in
 * order, as a 7-column week-row grid.
 */
export type MealPlanDetailPageMonthView = {
  /** The month's heading, pre-composed by the host (e.g. "October 2026"). */
  label: string;
  /**
   * The month's weeks, in order; each week's days render as one row of the
   * grid.
   */
  weeks: MealPlanDetailPageDay[][];
};

/**
 * The undo notice's view-model (#1016): the host composes the message naming
 * the reversible edit (e.g. "Deleted “Sunday Dinner”") and the action's visible
 * label (e.g. "Undo"); the page renders both through its internal Snackbar. The
 * dismiss control's label defaults to "Dismiss" when the host supplies
 * `onDismiss` without one.
 */
export type MealPlanDetailPageUndoNotice = {
  /** The notice's message, pre-composed by the host. */
  message: string;
  /** Visible label of the undo action (e.g. "Undo"). */
  actionLabel: string;
  /**
   * Accessible name of the undo action, when the visible label alone does not
   * name it (e.g. "Undo the last meal plan edit"); defaults to `actionLabel`.
   */
  actionAccessibilityLabel?: string;
  /**
   * Visible label of the dismiss control; defaults to "Dismiss". The control
   * renders only when the host also supplies the page's `onDismiss` callback.
   */
  dismissLabel?: string;
  /** Accessible name of the dismiss control; defaults to `dismissLabel`. */
  dismissAccessibilityLabel?: string;
};

/**
 * One option row in a picker panel (#1062): the panel widget's option
 * view-model under the page's name, so hosts compose picker options against the
 * page contract alone.
 */
export type MealPlanDetailPagePickerOption = MealPlanPickerOption;

/**
 * One picker panel's view-model (#1062): the entry picker and the move picker
 * share the panel, so they share this shape — the entry picker supplies the
 * search fields, the move picker omits them. It is the panel widget's own props
 * minus `open`: presence of the prop IS the open state, so the host owns the
 * lifecycle by supplying this prop only while the picker is open, performing
 * the add / move in `onSelect`, and clearing the prop on select or close. All
 * copy is host-composed, as with the rest of the page.
 */
export type MealPlanDetailPagePicker = Omit<MealPlanPickerPanelProps, 'open'>;

/**
 * The "Move to day…" trigger's view-model (#1062): supplying it renders the
 * trigger in the Entries section; its press is the host's cue to supply
 * `movePicker`.
 */
export type MealPlanDetailPageMoveTrigger = {
  /** Fires when the trigger is pressed. */
  onPress: () => void;
  /** Visible label of the trigger; defaults to "Move to day…". */
  label?: string;
  /**
   * Accessible name of the trigger; defaults to the trigger's existing
   * accessible name, "Move an entry to another day".
   */
  accessibilityLabel?: string;
};

type MealPlanDetailPageReadyProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  state: 'ready';
  /**
   * Optional undo notice (#1016): when present, the page renders its internal
   * Snackbar with the notice's message and action label. Omit or pass null to
   * render no snackbar — the page then renders exactly as before. The host owns
   * the notice's lifecycle, including any auto-dismiss timer: it clears the
   * notice when `onUndo` or `onDismiss` fires or when its timer expires.
   */
  undoNotice?: MealPlanDetailPageUndoNotice | null;
  /**
   * Undo the edit the notice names (#1016): fires when the snackbar's action
   * control is pressed. The host performs the restore and clears `undoNotice`.
   */
  onUndo?: () => void;
  /**
   * Dismiss the undo notice without undoing (#1016): fires when the snackbar's
   * dismiss control is pressed. The host clears `undoNotice`.
   */
  onDismiss?: () => void;
  /**
   * Optional entry picker (#1062): when present, the page renders its internal
   * picker panel with the view-model's search field over its option rows. Omit
   * or pass null to render no entry picker — the page then renders exactly as
   * before. The host supplies it in answer to the add-entry callbacks and
   * clears it on select or close.
   */
  entryPicker?: MealPlanDetailPagePicker | null;
  /**
   * Optional move picker (#1062): when present, the page renders its internal
   * picker panel with the view-model's options (the plan's entries, then its
   * days for the chosen entry — the two-step state stays host-owned). Omit or
   * pass null to render no move picker. The host supplies it in answer to
   * `moveTrigger`'s press and clears it on select or close.
   */
  movePicker?: MealPlanDetailPagePicker | null;
  /**
   * Optional "Move to day…" trigger (#1062): when present, the page renders the
   * trigger itself at the top of the Entries section. Omit or pass null to
   * render no trigger — the page then renders exactly as before.
   */
  moveTrigger?: MealPlanDetailPageMoveTrigger | null;
  /** The plan's title. */
  title: string;
  /** The plan's notes; omit or pass null to hide the line. */
  notes?: string | null;
  /**
   * The plan's date range, pre-composed ("2026-10-19 – 2026-10-25"); the app
   * passes it only when the plan has both dates, as the app view renders the
   * line only then.
   */
  dateRangeLabel?: string;
  /**
   * The plan's nutrition summary, pre-composed by the app's formatter; omit
   * when the plan has no summary. The line renders above the action row, and
   * again inside the goals section as its "Plan total" line — both, as in the
   * app.
   */
  nutritionLabel?: string;
  /**
   * Goal progress for the plan; null/omitted means the user has no goals set,
   * and the goals section shows its set-goals hint instead of rows. The section
   * itself renders when this or `nutritionLabel` is present, mirroring the app
   * view, which renders nothing when the plan has neither.
   */
  nutritionGoals?: MealPlanDetailPageNutritionGoals | null;
  /**
   * Optional weekly totals / per-day averages band (#414): the app's computed
   * totals and averages for the plan's nutrition fields, as pre-labelled rows.
   * Omit, pass null, or pass empty row lists to hide the band — the page then
   * renders exactly as it did before the band existed.
   */
  weeklyTotals?: MealPlanDetailPageWeeklyTotals | null;
  /**
   * Explicit control over the goals section's visibility (#78). `"auto"` (the
   * default) keeps the original rule: the section renders when the plan has
   * goal progress or a nutrition summary. `"shown"` forces the section even
   * with neither — the case the auto rule cannot express: the plan's nutrition
   * data is present but `status: "unavailable"`, so the app's formatter returns
   * no summary, and the plan has no goal progress; the old app view still
   * rendered the section there
   */
  /**
   * (keyed on the raw nutrition object), showing the set-goals hint card.
   * `"hidden"` suppresses the section even when the auto rule would render it.
   */
  goalsSectionVisibility?: 'auto' | 'shown' | 'hidden';
  /**
   * Optional: the goals section's "Set nutrition goals" link renders only when
   * the href is provided (in the app it navigates to the profile's goals).
   */
  goalsHref?: string;
  /**
   * The primary action's destination: the plan's shopping list (#248:
   * navigation crosses as an href).
   */
  shoppingListHref: string;
  /** The secondary action's destination: edit the plan (the form screen) (#248). */
  editHref: string;
  /** The plan's entries, in the app's order. */
  entries: MealPlanDetailPageEntry[];
  /**
   * Optional week view (#660): when present with at least one day, the Entries
   * section renders one column per day (with each day's totals below it)
   * instead of the flat entry list. Omit, pass null, or pass an empty day list
   * to render the flat list exactly as before — the host opts in when it can
   * supply grouped days. The weekly-totals band is unaffected.
   */
  weekView?: MealPlanDetailPageWeekView | null;
  /**
   * Optional month view (#954): when present with at least one week, the
   * Entries section renders the month grid instead of the week grid or flat
   * list. Omit, pass null, or pass an empty week list to render exactly as
   * before. Day selection in the grid routes through `onFocusedDayChange` into
   * the day view, whose previous/next navigation walks the month's days when
   * the host drives focus from the month model.
   */
  monthView?: MealPlanDetailPageMonthView | null;
  /**
   * Report a month-navigation intent (#954): the host owns the month model, so
   * the page only reports the direction and renders the model it is given next
   * — it never computes dates. Its presence renders the month grid's
   * previous/next month buttons.
   */
  onMonthChange?: (direction: 'previous' | 'next') => void;
  /**
   * Inline editing (eciperay #646, tranche 1) — every prop in this group is
   * optional; omit them all and the page renders read-only exactly as before.
   * Each handler's presence is what renders its affordance.
   */
  /**
   * Host-reported inline-edit failure, rendered above the Entries section (e.g.
   * a save conflict that could not be rebased).
   */
  editingError?: string | null;
  /**
   * Add a meal entry to a day: the host opens its picker and creates the entry
   * on that day. Renders the day's "Add meal" button (week and day views).
   */
  onAddMealToDay?: (day: MealPlanDetailPageDay) => void;
  /**
   * Add a standalone recipe entry to a day (both entry kinds are kept —
   * eciperay #646, open question 2). Renders the day's "Add recipe" button
   * beside "Add meal".
   */
  onAddRecipeToDay?: (day: MealPlanDetailPageDay) => void;
  /**
   * Add a recipe to a meal entry: the host opens its picker and adds the recipe
   * to the shared meal.
   */
  onAddRecipeToMeal?: (entry: MealPlanDetailPageEntry) => void;
  /**
   * Delete an entry from the plan: a meal entry's button reads "Delete meal"; a
   * recipe entry's reads "Delete recipe".
   */
  onDeleteEntry?: (entry: MealPlanDetailPageEntry) => void;
  /** Report a quantity edit for one entry. */
  onEntryQuantityChange?: (
    entry: MealPlanDetailPageEntry,
    quantity: number,
  ) => void;
  /**
   * Report a servings edit for one recipe entry (cook and eat are edited
   * independently, per #363).
   */
  onEntryServingsChange?: (
    entry: MealPlanDetailPageEntry,
    servings: {servingsToCook: number; servingsToEat: number},
  ) => void;
  /**
   * Delete one member from a meal entry (edits the shared meal through the
   * host's meals API).
   */
  onDeleteMember?: (
    entry: MealPlanDetailPageEntry,
    member: MealPlanDetailPageEntryMember,
  ) => void;
  /**
   * Report a servings edit for one meal member (edits the shared meal through
   * the host's meals API).
   */
  onMemberServingsChange?: (
    entry: MealPlanDetailPageEntry,
    member: MealPlanDetailPageEntryMember,
    servings: {servingsToCook: number; servingsToEat: number},
  ) => void;
  /**
   * Day view (eciperay #646, tranche 1): the id of the one day to render, or
   * null/omitted for the full week/flat rendering. Requires `weekView` days to
   * resolve against.
   */
  focusedDayId?: string | null;
  /**
   * Report a day-view navigation: a day id focuses that day; null returns to
   * the full rendering. Its presence renders the per-day "View day" buttons and
   * the day view's previous/next navigation.
   */
  onFocusedDayChange?: (dayId: string | null) => void;
  /**
   * Drag-and-drop render props (#965, mirroring #926 in
   * RecipeIngredientListView) — every prop in this group is optional; omit them
   * all and the page renders exactly as before. The DS owns the handle visual
   * (the DragHandleView grip passed to the handle callbacks); hosts keep drag
   * behavior and wrap what they are given in their own activators. No drag
   * library enters the DS.
   */
  /**
   * Wrap the DS-rendered drag grip for one entry in the host's drag activator.
   * The callback receives the entry and the DS grip element; its result renders
   * to the left of the entry's row, on the same row as its title, in every
   * layout that renders the entry in full (flat list, week grid, day view) and
   * to the left of the entry's title in the month grid's cells (#1121).
   */
  renderEntryDragHandle?: (
    entry: MealPlanDetailPageEntry,
    grip: ReactNode,
  ) => ReactNode;
  /**
   * Wrap the DS-rendered drag grip for one meal member in the host's drag
   * activator. The callback receives the entry, the member, and the DS grip
   * element; its result renders to the left of the member's row, on the same
   * row as its title.
   */
  renderMemberDragHandle?: (
    entry: MealPlanDetailPageEntry,
    member: MealPlanDetailPageEntryMember,
    grip: ReactNode,
  ) => ReactNode;
  /**
   * Wrap one day's rendered column in the host's droppable activator. The
   * callback receives the day and the rendered column (threaded through
   * WeekDayColumn's `renderWrapper` passthrough) in the week grid, the day
   * view, and the month grid's cells. The day's own `isDropTarget` /
   * `isDropActive` outline/highlight still renders on the column inside the
   * wrapper.
   */
  renderDayDropTarget?: (
    day: MealPlanDetailPageDay,
    children: ReactNode,
  ) => ReactNode;
  /**
   * Wrap one entry's rendered content in the host's droppable activator. The
   * callback receives the entry and its rendered content in every layout that
   * renders the entry in full (flat list, week grid, day view) and for each
   * entry in the month grid's cells (#1121). The entry's own `isDropTarget` /
   * `isDropActive` outline/highlight still renders inside the wrapper.
   */
  renderEntryDropTarget?: (
    entry: MealPlanDetailPageEntry,
    children: ReactNode,
  ) => ReactNode;
};

export type MealPlanDetailPageProps =
  | {
      /**
       * Discriminator naming the loading state: the host is still fetching the
       * meal plan and the page renders the skeleton shell.
       */
      state: 'loading';
      /**
       * The page footer data (#410): one footer object supplied by the host;
       * see BigFooter.
       */
      footer?: BigFooterData;
    }
  | MealPlanDetailPageReadyProps;

/**
 * Full-page meal plan detail view: plan meta, the nutrition goals section, the
 * shopping-list/edit actions, and the flat entry list in a scrolling shell.
 * Controlled — see the file header for the contract and the screen inventory it
 * mirrors.
 */
// The dummy skeleton rows for the loading Entries list (#278):
// exactly 3, from a frozen module-level constant — never
// generated per render (the CheckboxSelectList convention).
const LOADING_ENTRY_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

/**
 * The subtitle with the segments Stephen struck removed (his #1125 review,
 * 2026-12-09): host subtitles compose "Qty 1 · 3 recipes" for a meal and "Qty 1
 * · 4 servings · 520 cal" for a recipe — a meal shows neither its quantity nor
 * its recipe count, and a recipe shows no servings, so those segments drop out
 * here and only the remaining segments (nutrition) render. Returns undefined
 * when nothing else remains, so the row renders no subtitle line.
 */
function subtitleWithoutQuantityOrServings(
  subtitle: string | undefined,
): string | undefined {
  if (!subtitle) {
    return undefined;
  }
  const kept = subtitle
    .split(' · ')
    .filter(
      segment =>
        !segment.startsWith('Qty ') &&
        !/^\d+ recipes?$/.test(segment) &&
        !segment.toLowerCase().includes('serving'),
    );
  return kept.length > 0 ? kept.join(' · ') : undefined;
}

/**
 * The servings pill and its bottom sheet (Stephen's #1133 review, 2026-12-09 —
 * the RecipeDetailPage #1067 pattern, followed exactly): servings render as a
 * pressable Badge pill ("4 cook · 4 eat"); pressing it opens a BottomSheet
 * holding the servings fields — the "Servings to cook" and "Servings to eat"
 * NumberSteppers stacked vertically, as in the recipe page's servings sheet.
 * The sheet's open state is ephemeral view state held here; the servings
 */
/**
 * Values stay host-owned through `onServingsChange`. The sheet carries no Done
 * button: the scrim, a swipe down, or Escape dismisses it. On this layer
 * servings ARE shown — as this interactive pill, never as plain subtitle text
 * (the #1125 subtitle filter stands).
 */
type MealPlanServingsPillProps = {
  title: string;
  servingsToCook: number;
  servingsToEat: number;
  onServingsChange: (servings: {
    servingsToCook: number;
    servingsToEat: number;
  }) => void;
};

const MealPlanServingsPill: FC<MealPlanServingsPillProps> = props => {
  const [open, setOpen] = useState(false);
  const {title, servingsToCook, servingsToEat, onServingsChange} = props;
  const pillLabel = `${servingsToCook} cook · ${servingsToEat} eat`;
  const sheetTitle = `Servings · ${title}`;
  return (
    <>
      <Badge
        tone="info"
        accessibilityLabel={`Servings for ${title}, currently ${servingsToCook} to cook and ${servingsToEat} to eat`}
        onPress={() => {
          setOpen(true);
        }}
      >
        {pillLabel}
      </Badge>
      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title={sheetTitle}
      >
        <NumberStepper
          label="Servings to cook"
          decreaseAccessibilityLabel={`Decrease Servings to cook · ${title}`}
          increaseAccessibilityLabel={`Increase Servings to cook · ${title}`}
          value={servingsToCook}
          min={0}
          onChange={value => {
            onServingsChange({servingsToCook: value, servingsToEat});
          }}
        />
        <NumberStepper
          label="Servings to eat"
          decreaseAccessibilityLabel={`Decrease Servings to eat · ${title}`}
          increaseAccessibilityLabel={`Increase Servings to eat · ${title}`}
          value={servingsToEat}
          min={0}
          onChange={value => {
            onServingsChange({servingsToCook, servingsToEat: value});
          }}
        />
      </BottomSheet>
    </>
  );
};

export const MealPlanDetailPage: FC<MealPlanDetailPageProps> = props => {
  // Internal day-view state (#941, decision B): below the
  // tablet breakpoint the page switches to the day view on its
  // own; when the host does not drive the focus, this state
  // tracks the internally shown day (null = the first day).
  const [internalFocusedDayId, setInternalFocusedDayId] = useState<
    string | null
  >(null);
  const {width: windowWidth} = useWindowDimensions();
  const belowTablet =
    windowWidth > 0 && windowWidth < MEAL_PLAN_TABLET_BREAKPOINT;

  if (props.state === 'loading') {
    // Loading (#278, tranche 4): the skeleton mirrors the ready
    // layout's composition — the title at its own size, the
    // three meta lines, the goals SectionCard (its title bones
    // through its own loading state; its body lines as bones),
    // the Shopping list / Edit action row kept as inert
    // skeleton Buttons inside the scope, and the Entries
    // SectionCard holding the dummy ListItems. No real plan
    // content exists in this state to leak.
    return (
      <BigFooterShell footer={props.footer}>
        <ScreenContainer>
          <LoadingScope active>
            <Col gap="xxl">
              <TextSkeleton
                size="2xl"
                lines={1}
              />
              <TextSkeleton
                size="sm"
                lines={3}
              />
              <SectionCard
                title={pageCopy.nutritionGoalsTitle}
                loading
              >
                <TextSkeleton
                  size="sm"
                  lines={3}
                />
              </SectionCard>
              <ButtonRow>
                <Button onPress={inertNoop}>
                  {pageCopy.shoppingListLabel}
                </Button>
                <Button
                  variant="secondary"
                  onPress={inertNoop}
                >
                  {pageCopy.editLabel}
                </Button>
              </ButtonRow>
              <SectionCard
                title={pageCopy.entriesTitle}
                loading
              >
                <Col>
                  {LOADING_ENTRY_KEYS.map(key => (
                    <ListItem
                      key={key}
                      title={pageCopy.entryTitle}
                      subtitle={pageCopy.entrySubtitle}
                      onPress={inertNoop}
                      loading
                    />
                  ))}
                </Col>
              </SectionCard>
            </Col>
          </LoadingScope>
        </ScreenContainer>
      </BigFooterShell>
    );
  }

  const {
    undoNotice,
    onUndo,
    onDismiss,
    entryPicker,
    movePicker,
    moveTrigger,
    title,
    notes,
    dateRangeLabel,
    nutritionLabel,
    nutritionGoals,
    weeklyTotals,
    goalsSectionVisibility = 'auto',
    goalsHref,
    shoppingListHref,
    editHref,
    entries,
    weekView,
    monthView,
    onMonthChange,
    editingError,
    onAddMealToDay,
    onAddRecipeToDay,
    onAddRecipeToMeal,
    onDeleteEntry,
    onEntryQuantityChange,
    onEntryServingsChange,
    onDeleteMember,
    onMemberServingsChange,
    focusedDayId,
    onFocusedDayChange,
    renderEntryDragHandle,
    renderMemberDragHandle,
    renderDayDropTarget,
    renderEntryDropTarget,
  } = props;

  // One entry row's rendering, shared verbatim by the flat list
  // and the week view's day columns (#660) so navigation and
  // accessibility behaviour are identical in both.
  const entryServingsEditable = (entry: MealPlanDetailPageEntry) =>
    entry.kind === 'recipe' &&
    onEntryServingsChange !== undefined &&
    entry.servingsToCook !== undefined;

  // The entry's subtitle line, rendered BELOW the title row
  // (not inside it): the drag grip centers on the title line
  // alone, so the subtitle must not pull its row taller
  // (Stephen's #1125 review — the handle must align
  // vertically with the title).
  const renderEntrySubtitle = (entry: MealPlanDetailPageEntry) => {
    const subtitle = subtitleWithoutQuantityOrServings(entry.subtitle);
    return subtitle ? <Text variant="hint">{subtitle}</Text> : null;
  };

  const renderEntryRow = (entry: MealPlanDetailPageEntry) => (
    <ListItem
      title={entry.title}
      titleNumberOfLines={1}
      {...(entry.kind === 'recipe' && entry.isUnavailable
        ? {isDisabled: true, titleSuffix: ' (unavailable)'}
        : {})}
      href={entry.href}
    />
  );

  // One meal member's rendering (#646, tranche 1): the member's
  // row, then its servings steppers and delete action when the
  // host passes the member handlers. Member edits go to the
  // shared meal — the entry's `sharedMealNote` labels that
  // above the member list (rendered by renderEntry below).
  const renderMemberSubtitle = (member: MealPlanDetailPageEntryMember) => {
    const subtitle = subtitleWithoutQuantityOrServings(member.subtitle);
    return subtitle ? <Text variant="hint">{subtitle}</Text> : null;
  };

  const renderMemberTitle = (member: MealPlanDetailPageEntryMember) =>
    member.href ? (
      <ListItem
        title={member.title}
        titleNumberOfLines={1}
        {...(member.isUnavailable
          ? {isDisabled: true, titleSuffix: ' (unavailable)'}
          : {})}
        href={member.href}
      />
    ) : (
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {member.title}
        {member.isUnavailable ? ' (unavailable)' : ''}
      </Text>
    );

  const renderMemberRow = (
    entry: MealPlanDetailPageEntry,
    member: MealPlanDetailPageEntryMember,
  ) => (
    <Row
      gap="s"
      middle
    >
      {renderMemberDragHandle
        ? renderMemberDragHandle(entry, member, <DragHandleView />)
        : null}
      <Col
        grow
        shrink
        minWidth={0}
      >
        {renderMemberTitle(member)}
      </Col>
    </Row>
  );

  // Servings are the pill + sheet (Stephen's #1133 review):
  // the member's servings render as the MealPlanServingsPill,
  // whose bottom sheet holds the servings fields.
  const renderMemberServings = (
    entry: MealPlanDetailPageEntry,
    member: MealPlanDetailPageEntryMember,
  ) =>
    member.servingsToCook !== undefined &&
    onMemberServingsChange !== undefined ? (
      <MealPlanServingsPill
        title={member.title}
        servingsToCook={member.servingsToCook}
        servingsToEat={member.servingsToEat ?? member.servingsToCook}
        onServingsChange={servings => {
          onMemberServingsChange(entry, member, servings);
        }}
      />
    ) : null;

  const renderMemberDelete = (
    entry: MealPlanDetailPageEntry,
    member: MealPlanDetailPageEntryMember,
  ) =>
    onDeleteMember ? (
      <ButtonRow>
        <Button
          variant="secondary"
          tone="danger"
          size="sm"
          accessibilityLabel={`Remove ${member.title} from ${entry.title}`}
          onPress={() => {
            onDeleteMember(entry, member);
          }}
        >
          {pageCopy.deleteLabel}
        </Button>
      </ButtonRow>
    ) : null;

  const renderMember = (
    entry: MealPlanDetailPageEntry,
    member: MealPlanDetailPageEntryMember,
  ) => (
    // A meal's members are recipe pills stacked vertically
    // inside the meal container (Stephen's #1125 review):
    // every member carries the pill treatment — full radius,
    // resting border, surface background against the meal's
    // tint — whether or not it carries a drag handle.
    <Col
      key={member.id}
      borderWidth={1}
      borderColor="$borderColor"
      borderRadius={tokens.radii.xl}
      {...{backgroundColor: '$surface'}}
      p="s"
    >
      {renderMemberRow(entry, member)}
      {renderMemberSubtitle(member)}
      {renderMemberServings(entry, member)}
      {renderMemberDelete(entry, member)}
    </Col>
  );

  // One entry's full rendering (#646, tranche 1): its row, then
  // — only when the host passes the matching handlers — its
  // quantity/servings steppers, its meal members, and its
  // add/delete actions. With no editing handlers this is
  // exactly the read-only row above.
  const renderEntryQuantityStepper = (entry: MealPlanDetailPageEntry) => {
    const {quantity} = entry;
    if (
      entry.kind !== 'recipe' ||
      quantity === undefined ||
      onEntryQuantityChange === undefined
    ) {
      return null;
    }
    return (
      <NumberStepper
        layout="inline"
        label="Qty"
        decreaseAccessibilityLabel={`Decrease Quantity · ${entry.title}`}
        increaseAccessibilityLabel={`Increase Quantity · ${entry.title}`}
        value={quantity}
        min={1}
        onChange={value => {
          onEntryQuantityChange(entry, value);
        }}
      />
    );
  };

  // #1122 as amended by Stephen's #1133 review: an entry's
  // controls share one wrapping row — the quantity stepper
  // (recipes only) beside the servings pill, whose bottom
  // sheet holds the servings fields (the RecipeDetailPage
  // pattern). Servings never render as inline steppers or
  // subtitle text on this page.
  const renderEntryControls = (entry: MealPlanDetailPageEntry) => {
    const hasQuantity =
      entry.kind === 'recipe' &&
      onEntryQuantityChange !== undefined &&
      entry.quantity !== undefined;
    const hasServings = entryServingsEditable(entry);
    if (!hasQuantity && !hasServings) {
      return null;
    }
    return (
      <Row
        wrap
        gap="m"
        middle
      >
        {renderEntryQuantityStepper(entry)}
        {renderEntryServingsPill(entry)}
      </Row>
    );
  };

  const renderEntryServingsPill = (entry: MealPlanDetailPageEntry) => {
    if (
      entry.servingsToCook === undefined ||
      onEntryServingsChange === undefined
    ) {
      return null;
    }
    return (
      <MealPlanServingsPill
        title={entry.title}
        servingsToCook={entry.servingsToCook}
        servingsToEat={entry.servingsToEat ?? entry.servingsToCook}
        onServingsChange={servings => {
          onEntryServingsChange(entry, servings);
        }}
      />
    );
  };

  const renderEntryMembers = (entry: MealPlanDetailPageEntry) =>
    entry.kind === 'meal' && entry.members && entry.members.length > 0 ? (
      <>
        {(onMemberServingsChange || onDeleteMember) && entry.sharedMealNote ? (
          <Text variant="hint">{entry.sharedMealNote}</Text>
        ) : null}
        <Col gap="s">
          {entry.members.map(member => renderMember(entry, member))}
        </Col>
      </>
    ) : null;

  const renderEntryAddRecipeButton = (entry: MealPlanDetailPageEntry) =>
    entry.kind === 'meal' && onAddRecipeToMeal ? (
      <Button
        variant="secondary"
        size="sm"
        accessibilityLabel={`Add recipe to ${entry.title}`}
        onPress={() => {
          onAddRecipeToMeal(entry);
        }}
      >
        {pageCopy.addRecipeLabel}
      </Button>
    ) : null;

  const renderEntryDeleteButton = (entry: MealPlanDetailPageEntry) =>
    onDeleteEntry ? (
      <Button
        variant="secondary"
        tone="danger"
        size="sm"
        accessibilityLabel={
          entry.kind === 'meal'
            ? `Delete meal ${entry.title}`
            : `Delete recipe ${entry.title}`
        }
        onPress={() => {
          onDeleteEntry(entry);
        }}
      >
        {entry.kind === 'meal' ? 'Delete meal' : 'Delete recipe'}
      </Button>
    ) : null;

  // #1122: the entry's actions share one row instead of each
  // stacking on its own line.
  const renderEntryActions = (entry: MealPlanDetailPageEntry) =>
    (entry.kind === 'meal' && onAddRecipeToMeal) || onDeleteEntry ? (
      <ButtonRow>
        {renderEntryAddRecipeButton(entry)}
        {renderEntryDeleteButton(entry)}
      </ButtonRow>
    ) : null;

  // The host's wrapper element carries no key of its own, so
  // the wrapped entry is returned in a keyed fragment — the
  // entry keeps its list identity in every layout.
  const wrapEntryDropTarget = (
    entry: MealPlanDetailPageEntry,
    content: ReactNode,
  ) =>
    renderEntryDropTarget ? (
      <Fragment key={entry.id}>
        {renderEntryDropTarget(entry, content)}
      </Fragment>
    ) : (
      content
    );

  // Entry treatment (#1121 + #965): every entry carries a
  // resting-state border in the DS border token, card-like,
  // so a draggable entry reads as a thing you can pick up
  // at rest — not only while a drag is over it. The entry's
  // own isDropTarget / isDropActive fields stay visually
  // distinct from that resting border: a drop target
  // switches the border to dashed, and the active target
  // switches it to the primary token over the highlight.
  const renderEntryTitleRow = (entry: MealPlanDetailPageEntry) => (
    <Row
      gap="s"
      middle
    >
      {renderEntryDragHandle
        ? renderEntryDragHandle(entry, <DragHandleView />)
        : null}
      <Col
        grow
        shrink
        minWidth={0}
      >
        {renderEntryRow(entry)}
      </Col>
    </Row>
  );

  const renderEntryCard = (entry: MealPlanDetailPageEntry) => (
    <Col
      key={entry.id}
      p="s"
      borderWidth={1}
      borderColor={entry.isDropActive ? '$primary' : '$borderColor'}
      borderStyle={
        entry.isDropTarget && !entry.isDropActive ? 'dashed' : 'solid'
      }
      borderRadius={entry.kind === 'meal' ? tokens.radii.lg : tokens.radii.xl}
      {...(entry.kind === 'meal' || entry.isDropActive
        ? {backgroundColor: '$primarySubtle'}
        : {})}
    >
      {renderEntryTitleRow(entry)}
      {renderEntrySubtitle(entry)}
      {renderEntryControls(entry)}
      {renderEntryMembers(entry)}
      {renderEntryActions(entry)}
    </Col>
  );

  const renderEntry = (entry: MealPlanDetailPageEntry) =>
    wrapEntryDropTarget(entry, renderEntryCard(entry));

  // The week view (#660) renders only when the host supplies at
  // least one day; omitted/null/empty renders the flat list.
  const weekDays = weekView && weekView.days.length > 0 ? weekView.days : null;

  // One day's full rendering (#646, tranche 1), shared by the
  // week view's columns and the day view: its entries, its
  // totals strip, then — when the host passes the handlers —
  // its add actions and (outside the day view) its "View day"
  // button.
  const renderDayEntries = (visibleEntries: MealPlanDetailPageEntry[]) =>
    visibleEntries.length > 0 ? (
      <Col>{visibleEntries.map(renderEntry)}</Col>
    ) : (
      <Text variant="hint">{pageCopy.noEntriesLabel}</Text>
    );

  const renderDayTotals = (day: MealPlanDetailPageDay) => (
    <>
      {day.dailyTotals.map(row => (
        <DetailRow
          key={row.label}
          label={row.label}
          value={row.valueLabel}
        />
      ))}
      {day.satietyLabel ? (
        <DetailRow
          label="Satiety"
          value={day.satietyLabel}
        />
      ) : null}
    </>
  );

  const renderDayAddMealButton = (day: MealPlanDetailPageDay) =>
    onAddMealToDay ? (
      <Button
        variant="secondary"
        size="sm"
        accessibilityLabel={`Add meal to ${day.label}`}
        onPress={() => {
          onAddMealToDay(day);
        }}
      >
        {pageCopy.addMealLabel}
      </Button>
    ) : null;

  const renderDayAddRecipeButton = (day: MealPlanDetailPageDay) =>
    onAddRecipeToDay ? (
      <Button
        variant="secondary"
        size="sm"
        accessibilityLabel={`Add recipe to ${day.label}`}
        onPress={() => {
          onAddRecipeToDay(day);
        }}
      >
        {pageCopy.addRecipeLabel}
      </Button>
    ) : null;

  const renderDayAddActions = (day: MealPlanDetailPageDay) =>
    onAddMealToDay || onAddRecipeToDay ? (
      <ButtonRow>
        {renderDayAddMealButton(day)}
        {renderDayAddRecipeButton(day)}
      </ButtonRow>
    ) : null;

  const renderDayViewButton = (
    day: MealPlanDetailPageDay,
    inDayView: boolean,
  ) =>
    !inDayView && onFocusedDayChange ? (
      <ButtonRow>
        <Button
          variant="secondary"
          size="sm"
          ghost
          accessibilityLabel={`View ${day.label} on its own`}
          onPress={() => {
            onFocusedDayChange(day.id);
          }}
        >
          {pageCopy.viewDayLabel}
        </Button>
      </ButtonRow>
    ) : null;

  const renderDay = (day: MealPlanDetailPageDay, inDayView: boolean) => {
    // Week-grid truncation (#941, decision A): in the grid a
    // column renders at most WEEK_DAY_ENTRY_LIMIT entries and
    // the column adds its "+N more" line for the rest; the day
    // view renders every entry.
    const visibleEntries = inDayView
      ? day.entries
      : day.entries.slice(0, WEEK_DAY_ENTRY_LIMIT);
    const moreCount = day.entries.length - visibleEntries.length;
    return (
      <WeekDayColumn
        key={day.id}
        label={day.label}
        {...(day.dateLabel ? {dateLabel: day.dateLabel} : {})}
        {...(moreCount > 0 ? {moreCount} : {})}
        {...(day.isDropTarget ? {isDropTarget: true} : {})}
        {...(day.isDropActive ? {isDropActive: true} : {})}
        {...(renderDayDropTarget
          ? {
              renderWrapper: (children: ReactNode) =>
                renderDayDropTarget(day, children),
            }
          : {})}
      >
        {renderDayEntries(visibleEntries)}
        {renderDayTotals(day)}
        {renderDayAddActions(day)}
        {renderDayViewButton(day, inDayView)}
      </WeekDayColumn>
    );
  };

  // The month view (#954) renders only when the host supplies
  // at least one week; omitted/null/empty renders as before.
  const monthWeeks =
    monthView && monthView.weeks.length > 0 ? monthView.weeks : null;
  const monthDays = monthWeeks ? monthWeeks.flat() : null;

  // The day view resolves its focus against the week days when
  // the host supplies them, else against the month's days — a
  // month-only host's day selection must still land in the day
  // view, and its previous/next navigation walks that list.
  const focusDays = weekDays ?? monthDays;

  // One month cell's rendering (#954): the week column's
  // treatment at overview density — the day's entries as
  // bordered title entries (no steppers, members, or totals;
  // the day view owns those), truncated at the same DS-fixed
  // limit as the week grid with the column's "+N more" line
  // for the rest — and each title itself truncates to a

  // single line inside its entry (#1119), so a long title can
  // neither widen the cell nor overflow it — and
  // the same droppable-slot state passthrough as week columns
  // so tranche-4 drag-and-drop works against month cells.
  // Selecting the day routes through the focused-day handler
  // (the host's when supplied, else the internal day) and
  // lands in the existing day view.

  // One month entry (#1121): a real bordered entry, not a
  // bare title — the same resting-state border as a full
  // entry (dashed when it is a drop target, primary over the

  // highlight when a drag is over it), the DS drag grip
  // through the host's `renderEntryDragHandle` when supplied,
  // and the host's droppable wrapper through
  // `renderEntryDropTarget` when supplied, so an entry can
  // be dragged between days in the calendar view itself.
  // The title still truncates to a single line inside its
  // entry, so a long title can neither widen the entry nor
  // its cell (#1119).
  const renderMonthEntryTitleRow = (entry: MealPlanDetailPageEntry) => (
    <Row
      gap="xs"
      middle
    >
      {renderEntryDragHandle
        ? renderEntryDragHandle(entry, <DragHandleView />)
        : null}
      <Col
        grow
        shrink
        minWidth={0}
      >
        <Text
          variant="hint"
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {entry.title}
          {entry.kind === 'recipe' && entry.isUnavailable
            ? ' (unavailable)'
            : ''}
        </Text>
      </Col>
    </Row>
  );

  const renderMonthEntryCard = (entry: MealPlanDetailPageEntry) => (
    <Col
      key={entry.id}
      minWidth={0}
      p="xs"
      borderWidth={1}
      borderColor={entry.isDropActive ? '$primary' : '$borderColor'}
      borderStyle={
        entry.isDropTarget && !entry.isDropActive ? 'dashed' : 'solid'
      }
      borderRadius={entry.kind === 'meal' ? tokens.radii.md : tokens.radii.full}
      {...(entry.kind === 'meal' || entry.isDropActive
        ? {backgroundColor: '$primarySubtle'}
        : {})}
    >
      {renderMonthEntryTitleRow(entry)}
    </Col>
  );

  const renderMonthEntry = (entry: MealPlanDetailPageEntry) => {
    return wrapEntryDropTarget(entry, renderMonthEntryCard(entry));
  };

  const renderMonthDayEntries = (visibleEntries: MealPlanDetailPageEntry[]) =>
    visibleEntries.length > 0 ? (
      <Col
        minWidth={0}
        gap="xs"
      >
        {visibleEntries.map(entry => renderMonthEntry(entry))}
      </Col>
    ) : (
      <Text variant="hint">{pageCopy.noEntriesLabel}</Text>
    );

  const renderMonthDayViewButton = (day: MealPlanDetailPageDay) => (
    <ButtonRow>
      <Button
        variant="secondary"
        size="sm"
        ghost
        accessibilityLabel={`View ${day.label} on its own`}
        onPress={() => {
          handleFocusedDayChange(day.id);
        }}
      >
        {pageCopy.viewDayLabel}
      </Button>
    </ButtonRow>
  );

  const renderMonthDay = (day: MealPlanDetailPageDay) => {
    const visibleEntries = day.entries.slice(0, WEEK_DAY_ENTRY_LIMIT);
    const moreCount = day.entries.length - visibleEntries.length;
    return (
      <WeekDayColumn
        key={day.id}
        label={day.label}
        {...(day.dateLabel ? {dateLabel: day.dateLabel} : {})}
        {...(moreCount > 0 ? {moreCount} : {})}
        {...(day.isDropTarget ? {isDropTarget: true} : {})}
        {...(day.isDropActive ? {isDropActive: true} : {})}
        {...(renderDayDropTarget
          ? {
              renderWrapper: (children: ReactNode) =>
                renderDayDropTarget(day, children),
            }
          : {})}
      >
        {renderMonthDayEntries(visibleEntries)}
        {renderMonthDayViewButton(day)}
      </WeekDayColumn>
    );
  };

  // The day view (#646, tranche 1): one focused day with
  // previous/next navigation — also the phone presentation.
  // An unknown focused id falls back to the full rendering.
  const focusedDayIndex =
    focusDays && focusedDayId
      ? focusDays.findIndex(day => day.id === focusedDayId)
      : -1;
  const hostFocusedDay =
    focusedDayIndex >= 0 && focusDays ? focusDays[focusedDayIndex] : null;

  // Internal breakpoint switch (#941, decision B): below the
  // tablet breakpoint the week grid gives way to the day view
  // even when the host drives no focus — the shown day is the
  // host's focused day when it supplies one, else the
  // internally tracked day, starting at the first day. The
  // internally tracked day also backs month-grid day selection
  // (#954) when the host supplies no focus handler, at any
  // width: selecting a month cell lands in the day view.
  const internalDayIndex =
    focusDays && internalFocusedDayId
      ? focusDays.findIndex(day => day.id === internalFocusedDayId)
      : -1;
  const internalDay =
    internalDayIndex >= 0 && focusDays
      ? focusDays[internalDayIndex]
      : belowTablet && focusDays
        ? focusDays[0]
        : null;
  const focusedDay = hostFocusedDay ?? internalDay ?? null;
  const dayViewIndex =
    focusedDay && focusDays ? focusDays.indexOf(focusedDay) : -1;
  // Day navigation reports to the host when it supplies the
  // handler; otherwise it updates the internal day (#941).
  const handleFocusedDayChange =
    onFocusedDayChange ??
    ((dayId: string | null) => {
      setInternalFocusedDayId(dayId);
    });

  // The app's goals view renders nothing when the plan has
  // neither goal progress nor a nutrition summary — that is the
  // "auto" rule. The explicit visibility control (#78) overrides
  // it in both directions: "shown" covers the present-but-
  // unavailable nutrition case the auto rule cannot express,
  // "hidden" suppresses a section the data would have rendered.
  const autoShowGoals =
    (nutritionGoals !== undefined && nutritionGoals !== null) ||
    !!nutritionLabel;
  const showGoals =
    goalsSectionVisibility === 'shown' ||
    (goalsSectionVisibility !== 'hidden' && autoShowGoals);

  // The weekly-totals band (#414) renders only when the caller
  // supplies at least one row. Its rows pair per field — each
  // field's weekly total followed by its daily average, matched
  // by label; an average whose field has no total renders after
  // the paired fields. The kind wording is composed into the
  // row label here so the two row kinds stay plainly labelled.
  const weeklyTotalsBand = weeklyTotals
    ? [
        ...weeklyTotals.totals.flatMap(total => {
          const average = weeklyTotals.averages.find(
            row => row.label === total.label,
          );
          return [
            {
              key: `total-${total.label}`,
              label: `${total.label} · Weekly total`,
              valueLabel: total.valueLabel,
            },
            ...(average
              ? [
                  {
                    key: `average-${average.label}`,
                    label: `${average.label} · Daily average`,
                    valueLabel: average.valueLabel,
                  },
                ]
              : []),
          ];
        }),
        ...weeklyTotals.averages
          .filter(
            average =>
              !weeklyTotals.totals.some(row => row.label === average.label),
          )
          .map(average => ({
            key: `average-${average.label}`,
            label: `${average.label} · Daily average`,
            valueLabel: average.valueLabel,
          })),
      ]
    : [];

  const planTotalLabel = nutritionLabel
    ? `Plan total: ${nutritionLabel}`
    : '';
  const weekOrFlatContent = weekDays ? (
    <WeekDayColumns>
      {weekDays.map(day => renderDay(day, false))}
    </WeekDayColumns>
  ) : (
    <Col>{entries.map(renderEntry)}</Col>
  );
  const monthContent =
    monthWeeks && monthView ? (
      <>
        <Text>{monthView.label}</Text>
        {onMonthChange ? (
          <ButtonRow>
            <Button
              variant="secondary"
              size="sm"
              accessibilityLabel="Previous month"
              onPress={() => {
                onMonthChange('previous');
              }}
            >
              {pageCopy.previousMonthLabel}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              accessibilityLabel="Next month"
              onPress={() => {
                onMonthChange('next');
              }}
            >
              {pageCopy.nextMonthLabel}
            </Button>
          </ButtonRow>
        ) : null}
        {monthWeeks.map((week, weekIndex) => (
          <WeekDayColumns key={`${week[0]?.id ?? 'month-week'}-${weekIndex}`}>
            {week.map(day => renderMonthDay(day))}
          </WeekDayColumns>
        ))}
      </>
    ) : null;
  const monthOrWeekContent = monthContent ?? weekOrFlatContent;

  return (
    <BigFooterShell footer={props.footer}>
      <ScreenContainer>
        <Col gap="xxl">
          <Text variant="title">{title}</Text>
          {notes ? <Text variant="hint">{notes}</Text> : null}
          {dateRangeLabel ? <Text variant="hint">{dateRangeLabel}</Text> : null}
          {nutritionLabel ? <Text variant="hint">{nutritionLabel}</Text> : null}
          {showGoals ? (
            <SectionCard title={pageCopy.nutritionGoalsTitle}>
              {nutritionLabel ? (
                <Text variant="hint">{planTotalLabel}</Text>
              ) : null}
              {nutritionGoals ? (
                nutritionGoals.rows.map(row => (
                  <DetailRow
                    key={row.label}
                    label={row.label}
                    value={row.valueLabel}
                  />
                ))
              ) : (
                <Text variant="hint">{pageCopy.goalsHint}</Text>
              )}
              {goalsHref ? (
                <TextLink href={goalsHref}>{pageCopy.setGoalsLabel}</TextLink>
              ) : null}
            </SectionCard>
          ) : null}
          {weeklyTotalsBand.length > 0 ? (
            <SectionCard title={pageCopy.weeklyTotalsTitle}>
              {weeklyTotalsBand.map(row => (
                <DetailRow
                  key={row.key}
                  label={row.label}
                  value={row.valueLabel}
                />
              ))}
            </SectionCard>
          ) : null}
          <ButtonRow>
            <Button href={shoppingListHref}>
              {pageCopy.shoppingListLabel}
            </Button>
            <Button
              variant="secondary"
              href={editHref}
            >
              {pageCopy.editLabel}
            </Button>
          </ButtonRow>
          {editingError ? (
            <Alert
              severity="error"
              message={editingError}
            />
          ) : null}
          <SectionCard title={pageCopy.entriesTitle}>
            {moveTrigger ? (
              <MealPlanMoveTrigger
                onPress={moveTrigger.onPress}
                {...(moveTrigger.label ? {label: moveTrigger.label} : {})}
                {...(moveTrigger.accessibilityLabel
                  ? {accessibilityLabel: moveTrigger.accessibilityLabel}
                  : {})}
              />
            ) : null}
            {focusedDay && focusDays ? (
              <>
                <ButtonRow>
                  <Button
                    variant="secondary"
                    size="sm"
                    accessibilityLabel="Previous day"
                    disabled={dayViewIndex <= 0}
                    onPress={() => {
                      const previous = focusDays[dayViewIndex - 1];
                      if (previous) {
                        handleFocusedDayChange(previous.id);
                      }
                    }}
                  >
                    {pageCopy.previousDayLabel}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    accessibilityLabel="Next day"
                    disabled={dayViewIndex >= focusDays.length - 1}
                    onPress={() => {
                      const next = focusDays[dayViewIndex + 1];
                      if (next) {
                        handleFocusedDayChange(next.id);
                      }
                    }}
                  >
                    {pageCopy.nextDayLabel}
                  </Button>
                  {belowTablet ? null : (
                    <Button
                      variant="secondary"
                      size="sm"
                      ghost
                      accessibilityLabel="Show all days"
                      onPress={() => {
                        handleFocusedDayChange(null);
                      }}
                    >
                      {pageCopy.allDaysLabel}
                    </Button>
                  )}
                </ButtonRow>
                <WeekDayColumns>{renderDay(focusedDay, true)}</WeekDayColumns>
              </>
            ) : (
              monthOrWeekContent
            )}
          </SectionCard>
        </Col>
        {undoNotice ? (
          <Snackbar
            message={undoNotice.message}
            actionLabel={undoNotice.actionLabel}
            {...(onUndo ? {onAction: onUndo} : {})}
            {...(undoNotice.actionAccessibilityLabel
              ? {actionAccessibilityLabel: undoNotice.actionAccessibilityLabel}
              : {})}
            dismissLabel={undoNotice.dismissLabel ?? 'Dismiss'}
            {...(onDismiss ? {onDismiss} : {})}
            {...(undoNotice.dismissAccessibilityLabel
              ? {
                  dismissAccessibilityLabel:
                    undoNotice.dismissAccessibilityLabel,
                }
              : {})}
          />
        ) : null}
        {entryPicker ? <MealPlanPickerPanel {...entryPicker} /> : null}
        {movePicker ? <MealPlanPickerPanel {...movePicker} /> : null}
      </ScreenContainer>
    </BigFooterShell>
  );
};
