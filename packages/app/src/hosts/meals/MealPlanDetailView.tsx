import {
  buildMealPlanMonthView,
  buildMealPlanWeekView,
  buildWeeklyTotalsBand,
  formatSimpleNutrition,
  mealPlanEntryClientKey,
  mealPlanMonthForDay,
  shiftMealPlanMonth,
} from '@eciperay/client';
import type {
  MealPlanDetail,
  MealPlanEntry,
  NutritionGoalFieldProgress,
} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import {useLingui} from '@lingui/react';
import {useState} from 'react';
import {
  MealPlanDetailPage,
  type MealPlanDetailPageEntry,
  type MealPlanDetailPageNutritionGoals,
  type MealPlanDetailPagePicker,
} from '@spudly/ui';

import type {MealPlanInlineEditing} from './useMealPlanInlineEditing';

/**
 * The app host's own props. The shared client view-props type keeps the
 * callback shape because the web mirror's DOM view consumes it; this host
 * drives the DS page, whose navigation crosses as hrefs since @spudly/ui 1.15.0
 * (#248) — so the screen composes the destinations as deep links and the
 * entries' hrefs are built here from the entry's kind and target id through
 * `entryHref`.
 */
type MealPlanDetailViewOwnProps = {
  plan: MealPlanDetail;
  editHref: string;
  shoppingListHref: string;
  goalsHref: string;
  entryHref: (
    kind: 'meal' | 'recipe',
    targetId: string,
    title: string,
  ) => string;
  /**
   * Inline editing (#646, tranche 1): the screen's
   * useMealPlanInlineEditing result. When present, the view
   * passes the DS page its editing handlers, the day view's
   * focused day, and each meal entry's members (from the meals
   * API details the hook loads); when absent the page renders
   * read-only exactly as before.
   */
  inlineEditing?: MealPlanInlineEditing;
};

/**
 * The Meal plan detail screen's view (#49, Wave A): the design system's
 * MealPlanDetailPage renders the screen — plan meta, the nutrition-goals
 * section, the Shopping list / Edit actions, the flat entry list — and this
 * component is its app-side host. Everything the page must not own stays here:
 * the view-model mapping (the date range joined with " – " from the plan's raw
 * date strings, the nutrition summary composed by the app's formatter, the goal
 * rows' rounded actual / goal labels with the app's band wording, and each
 * entry's quantity meta line), in exactly the composition the hand-rolled view
 * rendered.
 *
 * Loading is the DS page's own state (#667): the screen renders the
 * page's `{state: 'loading'}` member while the plan loads, so this host
 * only ever drives the page in its ready state. A missing plan stays on
 * the loading state — there is no not-found UI, here or in the page.
 *
 * The goals section's composition mirrors NutritionGoalProgressView, which this
 * screen no longer renders (the section itself is view-modeled into the page,
 * not slotted — the app's goal view is pure presentation over this data). Rows
 * cover the three fields that view rendered — Calories, Protein, Satiety — in
 * its order; the progress type's carbs / fat fields were never rendered.
 * `nutritionGoals` is null exactly when the plan carries no goal progress, even
 * when every rendered field is unset (the old view keyed the rows-vs-hint
 * choice on the progress object, not on its fields).
 *
 * One visibility nuance rides on the DS contract: the page decides the goals
 * section's visibility itself, rendering it when the plan has goal progress or
 * a nutrition summary. The old view keyed the section on the raw nutrition
 * object, so a plan whose nutrition is present but unavailable (the formatter
 * returns no summary) with no goal progress still showed the set-goals hint
 * card. The page's `goalsSectionVisibility` prop (DS #78, @spudly/ui 1.4.0)
 * closes that gap: this host passes "shown" for exactly that case and "auto"
 * otherwise, so every case — the standalone nutrition line, the section's "Plan
 * total:" line, the hint, the set-goals link — composes identically to the old
 * view.
 */

const bandLabel = (
  i18n: I18n,
  band: NutritionGoalFieldProgress['band'],
): string => {
  if (band === 'under') {
    return i18n._({id: 'mealPlanDetail.goalBandBelow', message: 'Below goal'});
  }
  if (band === 'over') {
    return i18n._({id: 'mealPlanDetail.goalBandAbove', message: 'Above goal'});
  }
  return i18n._({id: 'mealPlanDetail.goalBandOnTrack', message: 'On track'});
};

/**
 * The entry picker's DS view-model (#811 — DS #1062): the page
 * renders its internal picker panel from this; the host keeps
 * the picker state and search, and composes every label the old
 * host panel rendered (title per request kind, the search
 * field's placeholder / accessible name, the kind prefix on each
 * option row, and the searching / empty guidance copy). Option
 * ids are the host option's `kind:id` pair — the panel reports
 * the whole DS option back, and the host maps it to its own
 * picker option for `selectPickerOption`.
 */
const entryPickerFor = (
  inlineEditing: MealPlanInlineEditing,
): MealPlanDetailPagePicker | null => {
  const {picker} = inlineEditing;
  if (!picker) {
    return null;
  }
  const isMeal = picker.kind === 'meal';
  return {
    title:
      picker.kind === 'meal'
        ? `Add a meal to ${picker.day}`
        : picker.kind === 'recipe'
          ? `Add a recipe to ${picker.day}`
          : `Add a recipe to ${picker.mealTitle}`,
    options: inlineEditing.pickerOptions.map(option => ({
      id: `${option.kind}:${option.id}`,
      label: option.title,
      prefix: option.kind === 'meal' ? 'Meal · ' : 'Recipe · ',
      accessibilityLabel: `Add ${option.title}`,
    })),
    onSelect: option => {
      const hostOption = inlineEditing.pickerOptions.find(
        candidate => `${candidate.kind}:${candidate.id}` === option.id,
      );
      if (hostOption) {
        inlineEditing.selectPickerOption(hostOption);
      }
    },
    onClose: inlineEditing.closePicker,
    closeAccessibilityLabel: 'Cancel adding',
    ...(inlineEditing.isSearching || inlineEditing.pickerOptions.length > 0
      ? {}
      : {
          emptyMessage: inlineEditing.searchText.trim()
            ? 'No matches found.'
            : isMeal
              ? 'Type to search your meals.'
              : 'Type to search recipes.',
        }),
    searchText: inlineEditing.searchText,
    onSearchChange: inlineEditing.setSearchText,
    searchPlaceholder: isMeal ? 'Search meals…' : 'Search recipes…',
    searchAccessibilityLabel: isMeal
      ? 'Search meals to add'
      : 'Search recipes to add',
    isSearching: inlineEditing.isSearching,
  };
};

const formatGoalNumber = (value: number): string =>
  Math.round(value).toLocaleString('en-US');

const goalRangeLabel = (
  i18n: I18n,
  field: NutritionGoalFieldProgress,
): string => {
  if (field.min !== null && field.max !== null) {
    return `${formatGoalNumber(field.min)}–${formatGoalNumber(field.max)}`;
  }
  if (field.min !== null) {
    return i18n._({
      id: 'mealPlanDetail.goalRangeAtLeast',
      message: 'at least {min}',
      values: {min: formatGoalNumber(field.min)},
    });
  }
  if (field.max !== null) {
    return i18n._({
      id: 'mealPlanDetail.goalRangeUpTo',
      message: 'up to {max}',
      values: {max: formatGoalNumber(field.max)},
    });
  }
  // Unreachable: progress is produced only when a bound is set.
  return '';
};

const goalValueLabel = (
  i18n: I18n,
  field: NutritionGoalFieldProgress,
): string =>
  `${formatGoalNumber(field.actual)} / ${goalRangeLabel(i18n, field)} · ${bandLabel(i18n, field.band)}`;

export const MealPlanDetailView = ({
  plan,
  editHref,
  shoppingListHref,
  goalsHref,
  entryHref,
  inlineEditing,
}: MealPlanDetailViewOwnProps) => {
  const {i18n} = useLingui();
  const nutritionLabel = formatSimpleNutrition(plan.nutrition) ?? undefined;

  const progress = plan.goalProgress;
  // Row labels carry a qualifier naming what the server actually
  // compared against the daily goals (#266): `comparePlanToGoals` uses
  // the plan's per-day average only when the plan has a valid date
  // range (the server sets `nutrition.perDay` only then — plan dates
  // are optional); with no valid range `perDay` is null and it falls
  // back to the whole-plan total. So the qualifier is "(per-day avg)"
  // exactly when `perDay` is present and "(plan total)" otherwise —
  // labelling the fallback total a daily average would be wrong for
  // undated plans. The DS page has no caption slot for the section, so
  // the label is the lever.
  //
  // Satiety is the exception: it carries neither qualifier. The server
  // computes it from aggregated nutrient ratios (protein share, energy
  // density, fiber per calorie — see `satietyForTotals` /
  // `calculateSatiety`), all scale-invariant, so the per-day figure and
  // the whole-plan figure are the same score and changing the plan
  // length does not change it. It is a plan-wide score, not an average
  // or a total (CodeRabbit on #272).
  const progressQualifier = plan.nutrition?.perDay
    ? i18n._({
        id: 'mealPlanDetail.goalQualifierPerDay',
        message: '(per-day avg)',
      })
    : i18n._({
        id: 'mealPlanDetail.goalQualifierPlanTotal',
        message: '(plan total)',
      });
  const nutritionGoals: MealPlanDetailPageNutritionGoals | null = progress
    ? {
        rows: [
          ...(progress.calories
            ? [
                {
                  label: `${i18n._({id: 'mealPlanDetail.goalCaloriesWord', message: 'Calories'})} ${progressQualifier}`,
                  valueLabel: goalValueLabel(i18n, progress.calories),
                },
              ]
            : []),
          ...(progress.proteinG
            ? [
                {
                  label: `${i18n._({id: 'mealPlanDetail.goalProteinWord', message: 'Protein'})} ${progressQualifier}`,
                  valueLabel: goalValueLabel(i18n, progress.proteinG),
                },
              ]
            : []),
          ...(progress.satietyScore
            ? [
                {
                  label: i18n._({
                    id: 'mealPlanDetail.goalSatietyLabel',
                    message: 'Satiety (plan-wide score)',
                  }),
                  valueLabel: goalValueLabel(i18n, progress.satietyScore),
                },
              ]
            : []),
        ],
      }
    : null;

  // DS #78: force the goals section (with its set-goals hint) for the one
  // case the page's own rule misses — nutrition present but unavailable (no
  // summary) and no goal progress; "auto" keeps the page's rule elsewhere.
  const goalsSectionVisibility: 'shown' | 'auto' =
    plan.nutrition !== null &&
    plan.nutrition.status === 'unavailable' &&
    progress === null
      ? 'shown'
      : 'auto';

  const toDetailEntry = (entry: MealPlanEntry): MealPlanDetailPageEntry => {
    const entryNutrition = formatSimpleNutrition(entry.nutrition);
    const nutritionSuffix = entryNutrition ? ` · ${entryNutrition}` : '';
    // Inline editing keys entries client-side (#646, tranche
    // 1): server entry ids churn on every whole-plan save, so
    // the DS entry id is the client key (`meal:<id>` /
    // `recipe:<id>` + day) and the editing handlers address
    // entries by it.
    const clientKey = mealPlanEntryClientKey(entry);
    if (entry.type === 'meal') {
      const mealDetail = inlineEditing?.mealDetailsByMealId.get(entry.mealId);
      // @spudly/ui does not re-export the entry-member type
      // (design-system src/pages/index.ts), so derive it from
      // the entry's members field.
      type EntryMember = NonNullable<
        MealPlanDetailPageEntry['members']
      >[number];
      const members: EntryMember[] | undefined = mealDetail
        ? mealDetail.members.map(member => ({
            id: `recipe:${member.recipeId}`,
            targetId: member.recipeId,
            href: entryHref('recipe', member.recipeId, member.title),
            title: member.title,
            subtitle: `Servings to cook: ${member.servingsToCook} · Servings to eat: ${member.servingsToEat}`,
            servingsToCook: member.servingsToCook,
            servingsToEat: member.servingsToEat,
            isUnavailable: member.accessLost,
          }))
        : undefined;
      return {
        id: clientKey,
        kind: 'meal',
        targetId: entry.mealId,
        href: entryHref('meal', entry.mealId, entry.title),
        title: entry.title,
        subtitle: `Qty ${entry.quantity} · ${entry.recipeCount} recipe${entry.recipeCount === 1 ? '' : 's'}${nutritionSuffix}`,
        quantity: entry.quantity,
        ...(members ? {members} : {}),
        // Meal-member edits edit the shared meal everywhere
        // it is used — labeled, per the approved lean on
        // #646's open question 1.
        ...(members && members.length > 0
          ? {
              sharedMealNote:
                "Editing this meal updates it everywhere it's used.",
            }
          : {}),
      };
    }
    return {
      id: clientKey,
      kind: 'recipe',
      targetId: entry.recipeId,
      href: entryHref('recipe', entry.recipeId, entry.title),
      title: entry.title,
      subtitle: `Qty ${entry.quantity} · Servings to cook: ${entry.servingsToCook} · Servings to eat: ${entry.servingsToEat}${nutritionSuffix}`,
      isUnavailable: entry.accessLost,
      quantity: entry.quantity,
      servingsToCook: entry.servingsToCook,
      servingsToEat: entry.servingsToEat,
    };
  };
  const entries: MealPlanDetailPageEntry[] = plan.entries.map(toDetailEntry);

  // Month view (DS #954, @spudly/ui 16 — #646 tranche 3): the
  // host owns the month model and its navigation. The displayed
  // month starts at the plan's anchor month (its start, else its
  // first dated entry) and shifts by whole months as the DS
  // page reports Previous/Next month intents through
  // onMonthChange — the DS never computes dates. When the month
  // builder can build a grid, the DS page renders it instead of
  // the week grid (the page's own precedence), so the month grid
  // is the desktop overview. The week view is still supplied
  // alongside: the page resolves the day view against the week
  // days first, which keeps every plan day focusable from the
  // grid (grouped days cover all dated entries and the plan's
  // range) and keeps the phone day view starting at the plan's
  // first day. Day selection in the grid routes through the
  // inline-editing hook's existing `onFocusedDayChange` handler
  // below. A plan with no day anchor gets no month navigation
  // (the builder returns null; the page keeps its week grid /
  // flat entry list).
  // Move picker (#811 — DS #1062): the page renders its internal
  // picker panel from the `movePicker` view-model below; the
  // two-step flow's selected entry is host state here (it lived
  // in the retired host panel before). Step one lists the plan's
  // entries; selecting one lists the plan's days, with the
  // entry's current day disabled and marked; selecting a day
  // performs the move through the hook and clears the selection.
  const [movePickerSelectedKey, setMovePickerSelectedKey] = useState<
    string | null
  >(null);
  const selectedMoveEntry = inlineEditing?.moveEntries.find(
    entry => entry.clientKey === movePickerSelectedKey,
  );
  const movePicker: MealPlanDetailPagePicker | null =
    inlineEditing && inlineEditing.isMovePickerOpen
      ? selectedMoveEntry
        ? {
            title: `Move “${selectedMoveEntry.title}” to…`,
            options: inlineEditing.moveDays.map(day => ({
              id: day,
              label: day,
              ...(day === selectedMoveEntry.day
                ? {suffix: ' (current day)'}
                : {}),
              disabled: day === selectedMoveEntry.day,
              accessibilityLabel: `Move ${selectedMoveEntry.title} to ${day}`,
            })),
            onSelect: option => {
              setMovePickerSelectedKey(null);
              inlineEditing.moveEntryToDay(selectedMoveEntry.clientKey, option.id);
            },
            onClose: () => {
              setMovePickerSelectedKey(null);
              inlineEditing.closeMovePicker();
            },
            closeAccessibilityLabel: 'Cancel moving',
            ...(inlineEditing.moveDays.length === 0
              ? {emptyMessage: 'No other days in this plan.'}
              : {}),
          }
        : {
            title: 'Move to day…',
            options: inlineEditing.moveEntries.map(entry => ({
              id: entry.clientKey,
              label: entry.title,
              ...(entry.day ? {detail: ` · ${entry.day}`} : {}),
              accessibilityLabel: `Move ${entry.title} to another day`,
            })),
            onSelect: option => {
              setMovePickerSelectedKey(option.id);
            },
            onClose: () => {
              setMovePickerSelectedKey(null);
              inlineEditing.closeMovePicker();
            },
            closeAccessibilityLabel: 'Cancel moving',
            ...(inlineEditing.moveEntries.length === 0
              ? {emptyMessage: 'No entries to move.'}
              : {}),
          }
      : null;

  const [monthShift, setMonthShift] = useState(0);
  const anchorDay =
    plan.startsOn ?? plan.entries.find(entry => entry.day)?.day;
  const monthView = anchorDay
    ? buildMealPlanMonthView(
        plan,
        toDetailEntry,
        shiftMealPlanMonth(mealPlanMonthForDay(anchorDay), monthShift),
      )
    : null;
  const onMonthChange = (direction: 'previous' | 'next') => {
    setMonthShift(shift => shift + (direction === 'next' ? 1 : -1));
  };

  return (
    <MealPlanDetailPage
      state="ready"
      title={plan.title}
      notes={plan.notes}
      dateRangeLabel={
        plan.startsOn && plan.endsOn
          ? `${plan.startsOn} – ${plan.endsOn}`
          : undefined
      }
      nutritionLabel={nutritionLabel}
      weeklyTotals={buildWeeklyTotalsBand(plan.nutrition)}
      // Week grid (DS #941, @spudly/ui 15 — #646 tranche 2): the
      // page renders this as its fixed 7-column no-wrap grid
      // at/above its tablet breakpoint (truncating each column at
      // its DS-fixed limit with "+N more") and switches internally
      // to the single-day view below it; the host supplies the full
      // per-day entry lists and does not reimplement either.
      weekView={buildMealPlanWeekView(plan, toDetailEntry)}
      monthView={monthView}
      {...(monthView ? {onMonthChange} : {})}
      nutritionGoals={nutritionGoals}
      goalsSectionVisibility={goalsSectionVisibility}
      goalsHref={goalsHref}
      shoppingListHref={shoppingListHref}
      editHref={editHref}
      entries={entries}
      {...(inlineEditing
        ? {
            editingError: inlineEditing.editingError,
            focusedDayId: inlineEditing.focusedDayId,
            ...inlineEditing.handlers,
            // Undo snackbar (#777, tranche 1 — DS #1016): the
            // Snackbar is an internal DS widget in @spudly/ui
            // 16.3.0, not a root export; the page renders it
            // itself from the undo notice the host supplies,
            // and the host keeps the undo state and timer.
            undoNotice: inlineEditing.pendingUndo
              ? {
                  message: inlineEditing.pendingUndo.message,
                  actionLabel: 'Undo',
                  actionAccessibilityLabel:
                    'Undo the last meal plan edit',
                  dismissLabel: 'Dismiss',
                  dismissAccessibilityLabel: 'Dismiss the undo message',
                }
              : null,
            onUndo: inlineEditing.undoLastEdit,
            onDismiss: inlineEditing.dismissUndo,
            // Entry / move pickers (#811 — DS #1062): the page
            // renders its internal picker panels and the
            // "Move to day…" trigger from these view-models;
            // the host keeps the picker state and callbacks only.
            entryPicker: entryPickerFor(inlineEditing),
            movePicker,
            moveTrigger: {
              onPress: () => {
                setMovePickerSelectedKey(null);
                inlineEditing.openMovePicker();
              },
              accessibilityLabel: 'Move an entry to another day',
            },
          }
        : {})}
    />
  );
};
