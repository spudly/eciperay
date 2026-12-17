/* eslint-disable max-lines, max-lines-per-function/max-lines-per-function -- single component's story catalog is one cohesive demo unit; splitting it across files would scatter the stories Chromatic and reviewers browse together (#902 T4) */
import type {Meta, StoryObj} from '@storybook/react-vite';
import type {FC} from 'react';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {mealPlanDetailFixture} from './mealPlanDetailFixtures.js';
import {
  MealPlanDetailPage,
  type MealPlanDetailPageDay,
  type MealPlanDetailPageEntry,
  type MealPlanDetailPageMonthView,
  type MealPlanDetailPagePickerOption,
} from './MealPlanDetailPage.js';

/**
 * Stories for the migrated MealPlanDetailPage (#1012, DS #1137), adapted from
 * spudly/design-system `main`
 * (src/pages/eciperay/MealPlanDetailPage.stories.tsx) beside the page copy;
 * they run in the web host's Storybook, which globs @eciperay/client stories
 * since the pages moved there (#1034).
 * All DS stories are carried over except LoadingOverlay (25 of 26).
 *
 * Adaptations: the DS theme global is dropped (host stories carry no theme
 */
/**
 * global); the footer fixture is the host's existing copy in feedbackFixtures
 * (#1000); the DS stories' inline fixtures (entries, goals, weekly totals, week
 * days, editable entries, and the shared week/shell/month prop sets) live in
 * mealPlanDetailFixtures beside the page and are aliased back to their DS names
 * below; the LoadingOverlay story is not carried over — its capture depends on
 * the DS-internal SkeletonOverlayFrame, the same reason MealCookingModePage's
 * LongBody story stayed behind (#1009); and the drag stories' DS-internal
 * Row/Col wrappers become plain fragments (the host's real drag wrappers live
 */
/**
 * in its MealPlanDrag bindings, not in stories).
 *
 * There is no NotFound story: the app screen has no not-found state (a missing
 * plan stays on its loading gate), so the component's state union has no such
 * member — see the component header.
 */
const meta: Meta<typeof MealPlanDetailPage> = {
  title: 'Pages/MealPlanDetailPage',
  component: MealPlanDetailPage,
};

export default meta;
type Story = StoryObj<typeof MealPlanDetailPage>;

const detailEntries = mealPlanDetailFixture.entries;
const detailWeeklyTotals = mealPlanDetailFixture.weeklyTotals;
const weekDays = mealPlanDetailFixture.weekDays;
const editableEntries = mealPlanDetailFixture.editableEntries;
const weekPlanProps = mealPlanDetailFixture.weekProps;
const weekShellProps = mealPlanDetailFixture.weekShellProps;
const monthPlanProps = {
  ...mealPlanDetailFixture.monthProps,
  entries: mealPlanDetailFixture.entries,
};

export const Default: Story = {
  render: () => (
    <>
      <MealPlanDetailPage
        footer={eciperayFooterFixture}
        {...weekPlanProps}
        entries={detailEntries}
      />
    </>
  ),
};

export const WeeklyTotals: Story = {
  // The weekly-totals band populated: each field renders its
  // weekly-total row paired with its daily-average row in the
  // "Weekly totals" section, beside the goals section. Every
  // other story omits the prop — the band renders only when
  // the caller supplies it.
  render: () => (
    <>
      <MealPlanDetailPage
        {...weekPlanProps}
        weeklyTotals={detailWeeklyTotals}
        entries={detailEntries}
      />
    </>
  ),
};

export const WeekView: Story = {
  // The week view populated: the Entries section renders one
  // column per supplied day, each with its entries and its
  // per-day totals + satiety below them, instead of the flat
  // list. The weekly-totals band still renders above it.
  render: () => (
    <>
      <MealPlanDetailPage
        {...weekPlanProps}
        weeklyTotals={detailWeeklyTotals}
        entries={detailEntries}
        weekView={{days: weekDays}}
      />
    </>
  ),
};

type WeekViewTruncatedStoryProps = Record<string, never>;

const WeekViewTruncatedStory: FC<WeekViewTruncatedStoryProps> = () => {
  return (
    <>
      <MealPlanDetailPage
        state="ready"
        title="This week"
        dateRangeLabel="2026-10-19 – 2026-10-25"
        shoppingListHref="/meal-plans/this-week/shopping-list"
        editHref="/meal-plans/this-week/edit"
        entries={detailEntries}
        weekView={{
          days: weekDays.map((day, index) => ({
            ...day,
            entries:
              index === 0
                ? [
                    ...detailEntries,
                    ...detailEntries.map(entry => ({
                      ...entry,
                      id: `${entry.id}-extra`,
                      title: `${entry.title} (second)`,
                    })),
                  ]
                : day.entries,
            ...(index === 2 ? {isDropTarget: true, isDropActive: true} : {}),
          })),
        }}
      />
    </>
  );
};

export const WeekViewTruncated: Story = {
  // Tranche 2 (#941): Monday carries six entries — the grid
  // column shows the DS-fixed limit and a "+2 more" line — and
  // Wednesday is the active drop target.
  render: () => <WeekViewTruncatedStory />,
};

export const NonSevenDay: Story = {
  // A 3-day plan: the week view renders exactly the days the
  // host supplies — no columns are invented to fill a week.
  render: () => (
    <>
      <MealPlanDetailPage
        state="ready"
        title="Long weekend"
        dateRangeLabel="2026-10-23 – 2026-10-25"
        shoppingListHref="/meal-plans/this-week/shopping-list"
        editHref="/meal-plans/this-week/edit"
        entries={detailEntries}
        weekView={{days: weekDays.slice(4)}}
      />
    </>
  ),
};

type EmptyDayStoryProps = Record<string, never>;

const EmptyDayStory: FC<EmptyDayStoryProps> = () => {
  return (
    <>
      <MealPlanDetailPage
        state="ready"
        title="This week"
        shoppingListHref="/meal-plans/this-week/shopping-list"
        editHref="/meal-plans/this-week/edit"
        entries={detailEntries}
        weekView={{
          days: [
            {
              id: 'day-monday',
              label: 'Monday',
              dateLabel: '2026-10-19',
              entries: detailEntries.slice(0, 1),
              dailyTotals: [
                {label: 'Calories', valueLabel: '1,850 cal'},
                {label: 'Protein', valueLabel: '118 g'},
              ],
              satietyLabel: '62',
            },
            {
              id: 'day-empty',
              label: 'Tuesday',
              dateLabel: '2026-10-20',
              entries: [],
              dailyTotals: [
                {label: 'Calories', valueLabel: '0 cal'},
                {label: 'Protein', valueLabel: '0 g'},
              ],
            },
          ],
        }}
      />
    </>
  );
};

export const EmptyDay: Story = {
  // A supplied day with no entries still gets its column, with
  // its empty-state line and the totals rows the host passed.
  render: () => <EmptyDayStory />,
};

export const Empty: Story = {
  // A plan with no entries and no meta beyond its title: the
  // "Entries" section renders bare, as the app renders it — this
  // screen has no empty message.
  render: () => (
    <>
      <MealPlanDetailPage
        footer={eciperayFooterFixture}
        state="ready"
        title="New plan draft"
        shoppingListHref="/meal-plans/this-week/shopping-list"
        editHref="/meal-plans/this-week/edit"
        entries={[]}
      />
    </>
  ),
};

export const Loading: Story = {
  render: () => (
    <>
      <MealPlanDetailPage
        footer={eciperayFooterFixture}
        state="loading"
      />
    </>
  ),
};

export const UndoNotice: Story = {
  // The #1016 undo snackbar: the host passes an undo notice
  // after a reversible edit (here, a deleted entry) and the
  // page renders its internal Snackbar at the bottom with the
  // notice's message, its Undo action, and a Dismiss control.
  // Every other story omits the notice — no snackbar renders.
  render: () => (
    <>
      <MealPlanDetailPage
        footer={eciperayFooterFixture}
        {...weekPlanProps}
        entries={detailEntries}
        undoNotice={{
          message: 'Deleted “Sunday Dinner”',
          actionLabel: 'Undo',
          actionAccessibilityLabel: 'Undo the last meal plan edit',
          dismissLabel: 'Dismiss',
          dismissAccessibilityLabel: 'Dismiss the undo message',
        }}
        onUndo={() => {
          /* noop */
        }}
        onDismiss={() => {
          /* noop */
        }}
      />
    </>
  ),
};

const pickerNoop = () => {
  /* noop */
};

// The entry picker's search results for "chicken", as the
// host's search would hand them to the page.
const entryPickerOptions: MealPlanDetailPagePickerOption[] = [
  ['recipe:grilled-chicken', 'Grilled chicken with roasted vegetables'],
  ['recipe:tikka-masala', 'Chicken tikka masala'],
].map(([id, label]) => ({
  id: id ?? '',
  prefix: 'Recipe · ',
  label: label ?? '',
  accessibilityLabel: `Add ${label ?? ''}`,
}));

// The move picker's day step for "Grilled chicken": Tuesday
// is its current day (disabled, suffixed), Friday the host's
// tracked selection.
const movePickerOptions: MealPlanDetailPagePickerOption[] = [
  'Monday',
  'Tuesday',
  'Friday',
].map(day => ({
  id: `day:${day}`,
  label: day,
  accessibilityLabel: `Move Grilled chicken to ${day}`,
  ...(day === 'Tuesday' ? {suffix: ' (current day)', disabled: true} : {}),
}));

export const EntryPicker: Story = {
  // The #1062 entry picker: the host supplies the picker
  // view-model (here in answer to an "Add recipe" action on
  // Friday) and the page renders its internal picker panel —
  // search field over the option rows — at the bottom of the
  // page. Handlers are no-ops here; the host runs the search
  // and performs the add.
  render: () => (
    <>
      <MealPlanDetailPage
        footer={eciperayFooterFixture}
        {...weekPlanProps}
        entries={detailEntries}
        weekView={{days: weekDays}}
        entryPicker={{
          title: 'Add a recipe to Friday',
          searchText: 'chicken',
          onSearchChange: pickerNoop,
          searchPlaceholder: 'Search recipes…',
          searchAccessibilityLabel: 'Search recipes to add',
          options: entryPickerOptions,
          onSelect: pickerNoop,
          onClose: pickerNoop,
          closeAccessibilityLabel: 'Cancel adding',
        }}
      />
    </>
  ),
};

export const MovePicker: Story = {
  // The #1062 move picker, second step: the trigger below
  // opened the picker, the host picked "Grilled chicken" in
  // the first step, and the panel now lists the plan's days —
  // the entry's current day disabled, Friday selected. The
  // two-step state is the host's; the page only renders the
  // step it is given.
  render: () => (
    <>
      <MealPlanDetailPage
        footer={eciperayFooterFixture}
        {...weekPlanProps}
        entries={detailEntries}
        weekView={{days: weekDays}}
        moveTrigger={{onPress: pickerNoop}}
        movePicker={{
          title: 'Move “Grilled chicken” to…',
          options: movePickerOptions,
          selectedValue: 'day:Friday',
          onSelect: pickerNoop,
          onClose: pickerNoop,
          closeAccessibilityLabel: 'Cancel moving',
        }}
      />
    </>
  ),
};

export const MoveTrigger: Story = {
  // The #1062 move trigger alone: supplying `moveTrigger`
  // renders the "Move to day…" trigger at the top of the
  // Entries section; its press is the host's cue to supply
  // `movePicker` (the MovePicker story). Every other story
  // omits it — no trigger renders.
  render: () => (
    <>
      <MealPlanDetailPage
        footer={eciperayFooterFixture}
        {...weekPlanProps}
        entries={detailEntries}
        moveTrigger={{onPress: pickerNoop}}
      />
    </>
  ),
};

export const NutritionUnavailable: Story = {
  // The #78 case: the plan's nutrition data is present but
  // unavailable, so the app passes no summary and no goals —
  // the auto rule would render no goals section at all. The
  // explicit visibility control forces the section so the
  // set-goals hint card renders, as the old app view did.
  render: () => (
    <>
      <MealPlanDetailPage
        footer={eciperayFooterFixture}
        state="ready"
        title="Harvest week"
        dateRangeLabel="2026-10-19 – 2026-10-25"
        goalsSectionVisibility="shown"
        goalsHref="/meal-plans/this-week/goals"
        shoppingListHref="/meal-plans/this-week/shopping-list"
        editHref="/meal-plans/this-week/edit"
        entries={detailEntries.slice(0, 1)}
      />
    </>
  ),
};

export const NoGoals: Story = {
  // Nutrition summary present but no goals set: the goals
  // section shows the plan total, its set-goals hint, and the
  // "Set nutrition goals" link.
  render: () => (
    <>
      <MealPlanDetailPage
        footer={eciperayFooterFixture}
        state="ready"
        title="Meal prep Sunday"
        dateRangeLabel="2026-10-26 – 2026-10-28"
        nutritionLabel="1,480 cal · Protein 96 g"
        goalsHref="/meal-plans/this-week/goals"
        shoppingListHref="/meal-plans/this-week/shopping-list"
        editHref="/meal-plans/this-week/edit"
        entries={detailEntries.slice(0, 1)}
      />
    </>
  ),
};

const editableDays: MealPlanDetailPageDay[] = weekDays.map((day, index) => ({
  ...day,
  entries: index === 0 ? editableEntries : day.entries,
}));

const noop = () => {
  /* noop */
};

/** The editable week/day stories' shared no-op handlers (#979 tranche 4). */
const editableHandlers = {
  onAddMealToDay: noop,
  onAddRecipeToDay: noop,
  onAddRecipeToMeal: noop,
  onDeleteEntry: noop,
  onEntryQuantityChange: noop,
  onEntryServingsChange: noop,
  onDeleteMember: noop,
  onMemberServingsChange: noop,
  onFocusedDayChange: noop,
};

export const Editable: Story = {
  render: () => (
    <>
      <MealPlanDetailPage
        {...weekPlanProps}
        entries={editableEntries}
        weekView={{days: editableDays}}
        {...editableHandlers}
      />
    </>
  ),
};

export const DayView: Story = {
  // The day view (eciperay #646, tranche 1): one focused day
  // with previous/next navigation and an All days return —
  // also the phone presentation for the week view.
  render: () => (
    <>
      <MealPlanDetailPage
        {...weekShellProps}
        entries={editableEntries}
        weekView={{days: editableDays}}
        focusedDayId={editableDays[0]?.id ?? null}
        {...editableHandlers}
      />
    </>
  ),
};

export const EditableFlatList: Story = {
  // The flat list in its editable form (#1122): no week view,
  // so the Entries section renders the editable entries as the
  // flat list — the meal entry with its two member recipes and
  // their servings steppers, and the recipe entry with its
  // quantity and servings steppers. This is the "All days"
  // presentation Stephen's #1122 screenshot showed stacked in
  // one skinny column.
  render: () => (
    <>
      <MealPlanDetailPage
        {...weekShellProps}
        entries={editableEntries}
        {...editableHandlers}
      />
    </>
  ),
};

export const EditableError: Story = {
  // An inline edit that failed (e.g. a save conflict the host
  // could not rebase) surfaces above the Entries section; the
  // plan itself still renders.
  render: () => (
    <>
      <MealPlanDetailPage
        state="ready"
        title="This week"
        shoppingListHref="/meal-plans/this-week/shopping-list"
        editHref="/meal-plans/this-week/edit"
        entries={editableEntries}
        weekView={{days: editableDays}}
        editingError="That change could not be saved — the plan changed elsewhere. Your latest plan is shown."
        onAddMealToDay={noop}
        onDeleteEntry={noop}
        onFocusedDayChange={noop}
      />
    </>
  ),
};

// Tranche 3 of eciperay #646 (DS #954): the month view. The
// host owns the month model — October 2026 laid out as five
// Monday-first weeks (Sep 28 – Nov 1) — and the page renders
// the week-row grid: each cell shows its entry titles up to
// the DS-fixed limit plus a "+N more" line, and its View day
// button routes into the day view. Month navigation reports
// through onMonthChange; the handlers are no-ops here.
const monthWeekdayLabels = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
] as const;

const buildMonthWeeks = (
  entriesForDay: (dayIndex: number) => MealPlanDetailPageEntry[],
): MealPlanDetailPageDay[][] =>
  Array.from({length: 5}, (_, weekIndex) =>
    Array.from({length: 7}, (_, weekdayIndex) => {
      const dayIndex = weekIndex * 7 + weekdayIndex;
      // Sep 28 2026 is a Monday; October has 31 days.
      const dayOfMonth =
        dayIndex - 2 > 0
          ? dayIndex - 2 <= 31
            ? dayIndex - 2
            : dayIndex - 33
          : 28 + dayIndex;
      const monthDay = dayIndex - 2;
      const inOctober = monthDay >= 1 && monthDay <= 31;
      return {
        id: `month-day-${dayIndex}`,
        label: `${monthWeekdayLabels[weekdayIndex]} ${inOctober ? monthDay : dayOfMonth}`,
        dateLabel: inOctober
          ? `2026-10-${String(monthDay).padStart(2, '0')}`
          : monthDay < 1
            ? `2026-09-${String(dayOfMonth).padStart(2, '0')}`
            : `2026-11-${String(dayOfMonth).padStart(2, '0')}`,
        entries: entriesForDay(dayIndex),
        dailyTotals: [
          {label: 'Calories', valueLabel: '1,850 cal'},
          {label: 'Protein', valueLabel: '118 g'},
        ],
        satietyLabel: '62',
      };
    }),
  );

const populatedMonthView: MealPlanDetailPageMonthView = {
  label: 'October 2026',
  weeks: buildMonthWeeks(dayIndex =>
    dayIndex % 4 === 3 ? [] : detailEntries.slice(0, (dayIndex % 3) + 1),
  ),
};

export const MonthView: Story = {
  // The month view populated: five week rows of day cells,
  // each cell showing its entry titles, with the month label
  // and Previous/Next month buttons above the grid.
  render: () => (
    <>
      <MealPlanDetailPage
        {...monthPlanProps}
        monthView={populatedMonthView}
        onMonthChange={noop}
        onFocusedDayChange={noop}
      />
    </>
  ),
};

export const MonthViewSparse: Story = {
  // A sparse month: most days are empty (their cells show the
  // empty-state line) and only a handful carry one entry.
  render: () => (
    <>
      <MealPlanDetailPage
        {...monthPlanProps}
        monthView={{
          label: 'October 2026',
          weeks: buildMonthWeeks(dayIndex =>
            dayIndex % 9 === 4 ? detailEntries.slice(0, 1) : [],
          ),
        }}
        onMonthChange={noop}
        onFocusedDayChange={noop}
      />
    </>
  ),
};

export const MonthViewOverflow: Story = {
  // One day carries six entries — its cell shows the DS-fixed
  // limit of titles and a "+2 more" line, mirroring the week
  // grid's truncation.
  render: () => (
    <>
      <MealPlanDetailPage
        {...monthPlanProps}
        monthView={{
          label: 'October 2026',
          weeks: buildMonthWeeks(dayIndex =>
            dayIndex === 10
              ? [
                  ...detailEntries,
                  ...detailEntries.map(entry => ({
                    ...entry,
                    id: `${entry.id}-extra`,
                    title: `${entry.title} (second)`,
                  })),
                ]
              : dayIndex % 4 === 3
                ? []
                : detailEntries.slice(0, (dayIndex % 3) + 1),
          ),
        }}
        onMonthChange={noop}
        onFocusedDayChange={noop}
      />
    </>
  ),
};

export const MonthViewLongTitles: Story = {
  // One day carries very long entry titles (#1119): its titles
  // truncate to a single line inside the cell, the cell keeps
  // exactly the same width as an empty day, and every week row
  // stays aligned — content never moves the grid.
  render: () => (
    <>
      <MealPlanDetailPage
        {...monthPlanProps}
        monthView={{
          label: 'October 2026',
          weeks: buildMonthWeeks(dayIndex =>
            dayIndex === 10
              ? detailEntries.map(entry => ({
                  ...entry,
                  title: `${entry.title} — an exceptionally long entry title that would widen its column if the cell let it`,
                }))
              : dayIndex % 4 === 3
                ? []
                : detailEntries.slice(0, (dayIndex % 3) + 1),
          ),
        }}
        onMonthChange={noop}
        onFocusedDayChange={noop}
      />
    </>
  ),
};

type DragAndDropStoryProps = Record<string, never>;

const DragAndDropStory: FC<DragAndDropStoryProps> = () => {
  return (
    <>
      <MealPlanDetailPage
        {...weekShellProps}
        entries={editableEntries}
        weekView={{
          days: editableDays.map((day, dayIndex) => ({
            ...day,
            ...(dayIndex === 0 ? {isDropTarget: true, isDropActive: true} : {}),
            entries: day.entries.map((entry, entryIndex) =>
              dayIndex === 0 && entryIndex === 0
                ? {...entry, isDropTarget: true, isDropActive: true}
                : entry,
            ),
          })),
        }}
        renderEntryDragHandle={(_entry, grip) => <>{grip}</>}
        renderMemberDragHandle={(_entry, _member, grip) => <>{grip}</>}
        renderDayDropTarget={(_day, children) => (
          // The wrapper takes the column's equal share of the
          // grid row (the column's own flex lives inside it).
          <>{children}</>
        )}
        renderEntryDropTarget={(_entry, children) => <>{children}</>}
      />
    </>
  );
};

export const DragAndDrop: Story = {
  // Tranche 4 of eciperay #646 (DS #965): the drag-and-drop
  // render props. Every entry and meal member renders its
  // drag handle through the host wrappers below (inert View
  // wrappers around the DS grip — the host's real activators
  // carry its drag behavior), every day column and entry is
  // wrapped in the host's droppable wrapper, Monday is the
  // active day drop target, and the first entry is the active
  // entry drop target. The wrappers here are inert: no drag
  // library enters the DS.
  render: () => <DragAndDropStory />,
};

type MonthViewDraggableStoryProps = Record<string, never>;

const MonthViewDraggableStory: FC<MonthViewDraggableStoryProps> = () => {
  return (
    <>
      <MealPlanDetailPage
        {...monthPlanProps}
        monthView={populatedMonthView}
        onMonthChange={noop}
        onFocusedDayChange={noop}
        renderEntryDragHandle={(_entry, grip) => <>{grip}</>}
        renderEntryDropTarget={(_entry, children) => <>{children}</>}
      />
    </>
  );
};

export const MonthViewDraggable: Story = {
  // Draggable month entries (#1121): every month entry is a
  // bordered entry carrying its drag handle through the
  // host's renderEntryDragHandle wrapper (inert here, as in
  // DragAndDrop) and wrapped in the host's droppable wrapper,
  // so entries can be dragged between days in the calendar
  // view itself — not bare titles, as the month view rendered
  // before #1121.
  render: () => <MonthViewDraggableStory />,
};

export const MonthViewDropTarget: Story = {
  // The droppable-slot state on month cells (tranche-4
  // drag-and-drop): one day is the active drop target
  // (highlighted) and another is a drop target (dashed
  // outline), exactly as on week columns.
  render: () => (
    <>
      <MealPlanDetailPage
        {...monthPlanProps}
        monthView={{
          label: 'October 2026',
          weeks: buildMonthWeeks(dayIndex =>
            dayIndex % 4 === 3
              ? []
              : detailEntries.slice(0, (dayIndex % 3) + 1),
          ).map(week =>
            week.map(day =>
              day.id === 'month-day-10'
                ? {...day, isDropTarget: true, isDropActive: true}
                : day.id === 'month-day-11'
                  ? {...day, isDropTarget: true}
                  : day,
            ),
          ),
        }}
        onMonthChange={noop}
        onFocusedDayChange={noop}
      />
    </>
  ),
};
