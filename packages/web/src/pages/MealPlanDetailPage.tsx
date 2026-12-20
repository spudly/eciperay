import {
  buildMealPlanMonthView,
  buildMealPlanWeekView,
  buildRecipePath,
  buildWeeklyTotalsBand,
  formatSimpleNutrition,
  MealPlanDetailPage as MealPlanDetailPageView,
  mealPlanDayDropId,
  mealPlanEntryClientKey,
  mealPlanEntryDragId,
  mealPlanMealDropId,
  mealPlanMemberDragId,
  mealPlanMonthForDay,
  queryKeys,
  shiftMealPlanMonth,
  type MealPlanDetailPageEntry,
  type MealPlanDetailPageNutritionGoals,
  type MealPlanDetailPagePicker,
  type MealPlanMonthRef,
} from '@eciperay/client';
import type {
  MealPlanDetail,
  MealPlanEntry,
  NutritionGoalFieldProgress,
} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import {useLingui} from '@lingui/react';
import {
  QueryErrorResetBoundary,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useState, type ReactNode} from 'react';
import {useParams} from 'react-router-dom';

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  rectIntersection,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';

import {
  MealPlanDayDropTarget,
  MealPlanDragHandle,
  MealPlanEntryDropTarget,
} from '../components/MealPlanDrag.js';
import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';
import {
  useMealPlanInlineEditing,
  type MealPlanInlineEditing,
} from './useMealPlanInlineEditing.js';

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

/**
 * The composition the retired web view rendered, folded into the DS page's
 * view-models exactly as the app host composes it: the date range joined from
 * the plan's raw date strings, the nutrition summary from the shared formatter,
 * and the goal rows' rounded actual / range labels. The row labels carry the
 * qualifier naming what the server compared against the daily goals (#266): the
 * per-day average only when the plan has a valid date range (`nutrition.perDay`
 * is set then); the whole-plan total otherwise. Satiety carries neither
 * qualifier — it is a plan-wide score at any plan length. The DS page has no
 * caption slot, so the label is the lever (the app's composition since its
 * rewire).
 *
 * One visibility nuance rides on the DS contract: the page renders the goals
 * section when the plan has goal progress or a nutrition summary; the retired
 * view keyed the section on the raw nutrition object, so a plan whose nutrition
 * is present but unavailable with no goal progress still showed the set-goals
 * hint card. `goalsSectionVisibility` (DS #78) passes "shown" for exactly that
 * case and "auto" otherwise.
 */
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

/**
 * The move picker's DS view-model (#811 — DS #1062): the page
 * renders its internal picker panel from this; the two-step
 * flow's selected entry is host state (held by
 * MealPlanDetailContent, passed through planDetailViewProps).
 * Step one lists the plan's entries; selecting one lists the
 * plan's days, with the entry's current day disabled and
 * marked; selecting a day performs the move through the hook
 * and clears the selection.
 */
const movePickerFor = (
  inlineEditing: MealPlanInlineEditing,
  movePickerState: {
    selectedKey: string | null;
    setSelectedKey: (key: string | null) => void;
  },
): MealPlanDetailPagePicker | null => {
  if (!inlineEditing.isMovePickerOpen) {
    return null;
  }
  const selected = inlineEditing.moveEntries.find(
    entry => entry.clientKey === movePickerState.selectedKey,
  );
  const onClose = () => {
    movePickerState.setSelectedKey(null);
    inlineEditing.closeMovePicker();
  };
  if (selected) {
    return {
      title: `Move “${selected.title}” to…`,
      options: inlineEditing.moveDays.map(day => ({
        id: day,
        label: day,
        ...(day === selected.day ? {suffix: ' (current day)'} : {}),
        disabled: day === selected.day,
        accessibilityLabel: `Move ${selected.title} to ${day}`,
      })),
      onSelect: option => {
        movePickerState.setSelectedKey(null);
        inlineEditing.moveEntryToDay(selected.clientKey, option.id);
      },
      onClose,
      closeAccessibilityLabel: 'Cancel moving',
      ...(inlineEditing.moveDays.length === 0
        ? {emptyMessage: 'No other days in this plan.'}
        : {}),
    };
  }
  return {
    title: 'Move to day…',
    options: inlineEditing.moveEntries.map(entry => ({
      id: entry.clientKey,
      label: entry.title,
      ...(entry.day ? {detail: ` · ${entry.day}`} : {}),
      accessibilityLabel: `Move ${entry.title} to another day`,
    })),
    onSelect: option => {
      movePickerState.setSelectedKey(option.id);
    },
    onClose,
    closeAccessibilityLabel: 'Cancel moving',
    ...(inlineEditing.moveEntries.length === 0
      ? {emptyMessage: 'No entries to move.'}
      : {}),
  };
};

const planDetailViewProps = (
  i18n: I18n,
  plan: MealPlanDetail,
  planId: string,
  inlineEditing?: MealPlanInlineEditing,
  monthNav?: {
    displayedMonth: MealPlanMonthRef;
    onMonthChange: (direction: 'previous' | 'next') => void;
  },
  dragState?: {activeId: string | null; overId: string | null},
  movePickerState?: {
    selectedKey: string | null;
    setSelectedKey: (key: string | null) => void;
  },
) => {
  const nutritionLabel = formatSimpleNutrition(plan.nutrition) ?? undefined;

  const progress = plan.goalProgress;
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
    // the DS entry id is the client key and the editing
    // handlers address entries by it.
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
            href: buildRecipePath({id: member.recipeId, title: member.title}),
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
        /* c8 ignore next -- the only caller (MealPlanDetailContent) always passes dragState, so the no-drag-state alternate cannot occur; c8 ignore is line-granular, so the whole single-line ternary is ignored */
        isDropTarget: dragState ? dragState.activeId !== null : undefined,
        isDropActive: dragState
          ? dragState.overId === mealPlanEntryDragId(clientKey) ||
            dragState.overId === mealPlanMealDropId(clientKey)
          /* c8 ignore start -- same dragState alternate as above */
          : undefined
          /* c8 ignore stop */
          ,
        targetId: entry.mealId,
        href: `/meals/${entry.mealId}`,
        title: entry.title,
        subtitle: `Qty ${entry.quantity} · ${entry.recipeCount} recipe${entry.recipeCount === 1 ? '' : 's'}${nutritionSuffix}`,
        quantity: entry.quantity,
        ...(members ? {members} : {}),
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
      /* c8 ignore next -- the only caller (MealPlanDetailContent) always passes dragState, so the no-drag-state alternate cannot occur; c8 ignore is line-granular, so the whole single-line ternary is ignored */
      isDropTarget: dragState ? dragState.activeId !== null : undefined,
      isDropActive: dragState
        ? dragState.overId === mealPlanEntryDragId(clientKey)
        /* c8 ignore start -- same dragState alternate as above */
        : undefined
        /* c8 ignore stop */
        ,
      targetId: entry.recipeId,
      href: buildRecipePath({id: entry.recipeId, title: entry.title}),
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
  // host owns the month model and its navigation. When the
  // month builder can build a grid for the displayed month, the
  // DS page renders it instead of the week grid (the page's own
  // precedence), so the month grid is the desktop overview.
  // Month drag-and-drop (#962, DS #1121 in @spudly/ui 17.2):
  // month cells render real entries through the SAME drag
  // render props supplied below (entry drag handles with the
  // shared mealPlanEntryDragId encodings, entry drop targets,
  // and day drop targets), and the entries/days built here
  // carry the same drop-target state as the week view's, so a
  // month-view drag lands in the page host's single DndContext
  // and resolves through the same drag-end move path as a
  // week-view drag — there is no month-specific move code. The
  // week view is still supplied alongside: the page resolves
  // the day view against the week days first, which keeps every
  // plan day focusable from the grid (grouped days cover all
  // dated entries and the plan's range) and keeps the phone
  // day view starting at the plan's first day. Day selection in
  // the grid routes through the inline-editing hook's existing
  // `onFocusedDayChange` handler below.
  const monthViewRaw = monthNav
    ? buildMealPlanMonthView(plan, toDetailEntry, monthNav.displayedMonth)
    : null;
  // Drop-target state (#646, tranche 4): while a drag is active
  // every day/entry is a drop target; the one under the pointer
  // is active. The DS renders the outline/highlight from these
  // fields — the host only reports them.
  const withDayDropState = <
    TDay extends {id: string; entries: MealPlanDetailPageEntry[]},
  >(
    day: TDay,
  ): TDay => ({
    ...day,
    /* c8 ignore next -- the only caller (MealPlanDetailContent) always passes dragState, so the no-drag-state alternate cannot occur; c8 ignore is line-granular, so the whole single-line ternary is ignored */
    isDropTarget: dragState ? dragState.activeId !== null : undefined,
    isDropActive: dragState
      ? dragState.overId === mealPlanDayDropId(day.id)
      /* c8 ignore start -- same dragState alternate as above */
      : undefined
      /* c8 ignore stop */
      ,
  });
  const weekViewRaw = buildMealPlanWeekView(plan, toDetailEntry);
  const weekView = weekViewRaw
    ? {...weekViewRaw, days: weekViewRaw.days.map(withDayDropState)}
    : weekViewRaw;
  const monthView = monthViewRaw
    ? {
        ...monthViewRaw,
        weeks: monthViewRaw.weeks.map(week => week.map(withDayDropState)),
      }
    : monthViewRaw;

  return {
    state: 'ready' as const,
    title: plan.title,
    notes: plan.notes,
    dateRangeLabel:
      plan.startsOn && plan.endsOn
        ? `${plan.startsOn} – ${plan.endsOn}`
        : undefined,
    nutritionLabel,
    // Weekly totals + per-day averages band (DS #414), composed from
    // the plan's eaten nutrition (#363): totals from the plan totals,
    // averages from its per-day figure.
    weeklyTotals: buildWeeklyTotalsBand(plan.nutrition),
    // Week view (#539 / DS #660): entries grouped by their day with
    // per-day totals from servings eaten; null when the plan has no
    // day anchor, in which case the page keeps its flat entry list.
    // Week grid (DS #941, @spudly/ui 15 — #646 tranche 2): the page
    // renders this as its fixed 7-column no-wrap grid at/above its
    // tablet breakpoint (truncating each column at its DS-fixed
    // limit with "+N more") and switches internally to the
    // single-day view below it; the host supplies the full per-day
    // entry lists and does not reimplement either behavior.
    weekView,
    monthView,
    ...(monthView && monthNav
      ? {onMonthChange: monthNav.onMonthChange}
      : {}),
    nutritionGoals,
    goalsSectionVisibility,
    goalsHref: '/profile',
    shoppingListHref: `/meal-plans/${planId}/shopping-list`,
    editHref: `/meal-plans/${planId}/edit`,
    entries,
    ...(inlineEditing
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
          // The only caller always passes movePickerState with
          // inlineEditing (the c8-ignored alternate below).
          entryPicker: entryPickerFor(inlineEditing),
          /* c8 ignore next -- movePickerState is always supplied alongside inlineEditing by MealPlanDetailContent */
          movePicker: movePickerState ? movePickerFor(inlineEditing, movePickerState) : null,
          moveTrigger: {
            onPress: () => {
              movePickerState?.setSelectedKey(null);
              inlineEditing.openMovePicker();
            },
            accessibilityLabel: 'Move an entry to another day',
          },
          // Drag-and-drop (#646, tranche 4 — DS #965 render
          // props): the DS drag activator wired to the host's
          // dnd-kit bindings, and the day/entry wrappers
          // registering the host's droppable nodes. Entry/member
          // drag ids are the shared client core's encodings.
          // These same props serve the month grid (#962 — DS
          // #1121): the DS invokes them for each month-cell
          // entry and day cell too, with the identical entry
          // models, so month drag ids cannot collide with the
          // week view's — they ARE the week view's encodings,
          // and only one view renders at a time.
          renderEntryDragHandle: (
            entry: MealPlanDetailPageEntry,
            grip: ReactNode,
          ) => (
            <MealPlanDragHandle
              dragId={mealPlanEntryDragId(entry.id)}
              label={`Drag ${entry.title}`}
              grip={grip}
            />
          ),
          renderMemberDragHandle: (
            entry: MealPlanDetailPageEntry,
            member: NonNullable<MealPlanDetailPageEntry['members']>[number],
            grip: ReactNode,
          ) =>
            member.targetId ? (
              <MealPlanDragHandle
                dragId={mealPlanMemberDragId(entry.id, member.targetId)}
                label={`Drag ${member.title}`}
                grip={grip}
              />
            ) : (
              /* c8 ignore next -- members are built by toDetailEntry above with targetId always set to the member's recipeId, so a member without a targetId cannot occur */
              grip
            ),
          renderDayDropTarget: (
            day: {id: string},
            children: ReactNode,
          ) => (
            <MealPlanDayDropTarget dayId={day.id}>
              {children}
            </MealPlanDayDropTarget>
          ),
          renderEntryDropTarget: (
            entry: MealPlanDetailPageEntry,
            children: ReactNode,
          ) => (
            <MealPlanEntryDropTarget
              clientKey={entry.id}
              isMeal={entry.kind === 'meal'}
            >
              {children}
            </MealPlanEntryDropTarget>
          ),
        }
      /* c8 ignore start -- the only caller (MealPlanDetailContent) always passes inlineEditing, so the no-editing alternate cannot occur */
      : {}
      /* c8 ignore stop */
      ),
  };
};

// The meal-plans route answers a missing plan with 404 and
// `{error: 'Meal plan not found'}`, which the API client throws as that
// message (a body without an `error` field falls back to
// `API error <status>:`); either shape reads as not found.
const isMealPlanNotFoundError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message === 'Meal plan not found' ||
    error.message.startsWith('API error 404'));

type MealPlanDetailSuspenseContentProps = {
  planId: string;
};

/**
 * The meal plan detail section (#1229 tranche 7): the plan read,
 * converted to `useSuspenseQuery`. The old `enabled:
 * planId.length > 0` gate is restructured, not swapped: the host
 * renders this content component only when the route carries a
 * plan id (a conditionally rendered child), so the hook itself
 * is ungated. A failure throws to the section's
 * QueryErrorBoundary in the host instead of the old error-state
 * branches — the boundary's fallback reads the failed query's
 * error off the query cache (the ShoppingListPage
 * `getQueryState` precedent) so a 404 still renders the
 * not-found view while any other failure renders the generic
 * error view with a retry.
 */
const MealPlanDetailSuspenseContent = ({
  planId,
}: MealPlanDetailSuspenseContentProps) => {
  const {data: plan} = useSuspenseQuery({
    queryKey: queryKeys.mealPlan(planId),
    queryFn: () => eciperay.mealPlans.get(planId),
  });

  // A 404 wins over a cached plan: after a plan is deleted
  // elsewhere, a detail refetch answers 404 while TanStack Query
  // retains the cached data, so a suspense query (which keeps
  // rendering its cached plan on a background refetch failure)
  // would keep showing the deleted plan. A disabled observer on
  // the same key fetches nothing itself; it only surfaces the
  // shared query's settled error, and a not-found error is
  // thrown to the same boundary so the fallback's not-found
  // distinction applies to refetch failures too. Any other
  // refetch failure keeps the cached plan, exactly as the
  // pre-conversion page rendered it.
  const {error: refetchError} = useQuery({
    queryKey: queryKeys.mealPlan(planId),
    queryFn: () => eciperay.mealPlans.get(planId),
    enabled: false,
  });
  if (isMealPlanNotFoundError(refetchError)) {
    throw refetchError;
  }

  // A settled query with no plan means the plan does not exist
  // (deleted or a bad link): show a not-found state instead of
  // gating on `!plan` forever, which left the page on the
  // loading skeleton indefinitely (#260).
  if (!plan) {
    return <RouteErrorView isNotFound />;
  }

  return <MealPlanDetailContent plan={plan} planId={planId} />;
};

export const MealPlanDetailPage = () => {
  const {planId = ''} = useParams();
  const queryClient = useQueryClient();

  // No plan id in the route: nothing can load, so it reads as
  // not found rather than a disabled query's endless pending
  // state — and the suspense content below is rendered only
  // with a plan id (#1229 constraint: no gated suspense
  // queries).
  if (!planId) {
    return <RouteErrorView isNotFound />;
  }

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => {
            // The boundary's fallback receives only the retry,
            // so the not-found distinction is read off the
            // failed query's cached error (the host owns the
            // query key): a 404 is an answer — the plan does
            // not exist — while any other failure is transient
            // and offers the retry.
            const error = queryClient.getQueryState(
              queryKeys.mealPlan(planId),
            )?.error;
            if (isMealPlanNotFoundError(error)) {
              return <RouteErrorView isNotFound />;
            }
            return (
              <RouteErrorView
                isNotFound={false}
                action={{label: 'Try again', onPress: retry}}
              />
            );
          }}
        >
          {/* The Suspense fallback renders the DS page in its
              loading state (#667), exactly as the old isLoading
              gate presented it while the read was in flight (a
              paused offline fetch stays here too: it suspends
              rather than settling). */}
          <Suspense fallback={<MealPlanDetailPageView state="loading" />}>
            <MealPlanDetailSuspenseContent planId={planId} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};

/**
 * The loaded plan's content: the DS detail view wired for
 * inline editing (#646, tranche 1) plus the entry picker panel
 * when an Add intent is open. Split from the page so the
 * editing hook only runs with a loaded plan.
 */
const MealPlanDetailContent = ({
  plan,
  planId,
}: {
  plan: MealPlanDetail;
  planId: string;
}) => {
  const {i18n} = useLingui();
  const inlineEditing = useMealPlanInlineEditing(plan);
  // Month navigation (#646 tranche 3): the displayed month
  // starts at the plan's anchor month (its start, else its first
  // dated entry) and shifts by whole months as the DS page
  // reports Previous/Next month intents through onMonthChange —
  // the DS never computes dates. A plan with no day anchor gets
  // no month navigation (its month builder returns null and the
  // page keeps its flat entry list).
  const [monthShift, setMonthShift] = useState(0);
  // Drag state (#646, tranche 4): the active/over ids feed the
  // DS drop-target outline/highlight through planDetailViewProps;
  // drag-end resolves through the inline-editing hook into the
  // shared client drag core.
  // Move picker (#811 — DS #1062): the two-step flow's selected
  // entry is host state here; planDetailViewProps composes the
  // DS movePicker view-model from it.
  const [movePickerSelectedKey, setMovePickerSelectedKey] = useState<
    string | null
  >(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [overDragId, setOverDragId] = useState<string | null>(null);
  const dragSensors = useSensors(
    useSensor(PointerSensor, {activationConstraint: {distance: 5}}),
    useSensor(KeyboardSensor),
  );
  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
    setOverDragId(null);
  };
  const handleDragOver = (event: DragOverEvent) => {
    setOverDragId(event.over ? String(event.over.id) : null);
  };
  const handleDragEnd = (event: DragEndEvent) => {
    inlineEditing.handleDragEnd(
      String(event.active.id),
      event.over ? String(event.over.id) : null,
    );
    setActiveDragId(null);
    setOverDragId(null);
  };
  const handleDragCancel = () => {
    setActiveDragId(null);
    setOverDragId(null);
  };
  const anchorDay =
    plan.startsOn ?? plan.entries.find(entry => entry.day)?.day;
  const monthNav = anchorDay
    ? {
        displayedMonth: shiftMealPlanMonth(
          mealPlanMonthForDay(anchorDay),
          monthShift,
        ),
        onMonthChange: (direction: 'previous' | 'next') => {
          setMonthShift(shift => shift + (direction === 'next' ? 1 : -1));
        },
      }
    : undefined;
  return (
    <>
      <DndContext
        sensors={dragSensors}
        collisionDetection={rectIntersection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <MealPlanDetailPageView
          {...planDetailViewProps(
            i18n,
            plan,
            planId,
            inlineEditing,
            monthNav,
            {
              activeId: activeDragId,
              overId: overDragId,
            },
            {
              selectedKey: movePickerSelectedKey,
              setSelectedKey: setMovePickerSelectedKey,
            },
          )}
        />
      </DndContext>
    </>
  );
};
