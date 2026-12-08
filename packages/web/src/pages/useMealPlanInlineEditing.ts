import {
  buildMealInputWithAddedRecipe,
  buildMealInputWithMemberServings,
  buildMealInputWithoutMember,
  buildMealInputsForMemberMove,
  buildWrappedMealInput,
  captureMealPlanDragUndo,
  captureMealPlanUndo,
  errorMessage,
  groupMealPlanEntriesByDay,
  mealPlanDragOutcomeForDragIds,
  mealPlanEntryClientKey,
  queryKeys,
  recipeFormSearchQueryOptions,
  saveMealEdit,
  saveMealPlanDragUndo,
  saveMealPlanEdit,
  saveMealPlanUndo,
  useDebouncedValue,
  type MealPlanDragOutcome,
  type MealPlanEntryEdit,
  type MealPlanUndo,
} from '@eciperay/client';
import type {MealPlanDetail, MealPlanEntry} from '@eciperay/types';
import {useMutation, useQueries, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useMemo, useRef, useState} from 'react';

import {eciperay as api} from '../lib/api.js';

/**
 * Inline editing for the meal plan detail screen (#646,
 * tranche 1): the host half of the DS MealPlanDetailPage's
 * editing props. Every DS intent becomes one edit through the
 * client core (mealPlanInlineEdits): plan edits mutate the
 * in-memory plan, rebuild the whole-plan input, and PUT with
 * expectedUpdatedAt (409 → refetch + rebase the single edit);
 * meal-content edits go through the meals API whole-object PUT
 * the same way. Entries are addressed by CLIENT key
 * (`meal:<id>` / `recipe:<id>` + day) because server entry ids
 * churn on every save — the detail view sets each DS entry's
 * id to that key, so handlers here read it straight off the
 * entry they are handed.
 *
 * The picker state lives here too: an Add intent records what
 * is being picked (a meal for a day, a recipe for a day, or a
 * recipe for a meal) and the host passes it to the DS page as
 * its entryPicker view-model (#811 — DS #1062); picking an
 * option performs the add and closes it.
 */

export type MealPlanPickerRequest =
  | {kind: 'meal'; day: string}
  | {kind: 'recipe'; day: string}
  | {kind: 'recipeToMeal'; mealId: string; mealTitle: string};

export type MealPlanPickerOption = {
  kind: 'meal' | 'recipe';
  id: string;
  title: string;
  servings?: number;
};

type DsEntryLike = {id: string; kind: 'meal' | 'recipe'; targetId: string; title: string};
type DsMemberLike = {id: string; targetId?: string; title: string};

/** The undo snackbar's auto-dismiss window (#777, tranche 1). */
const UNDO_SNACKBAR_AUTO_DISMISS_MS = 8000;

export const useMealPlanInlineEditing = (plan: MealPlanDetail) => {
  const queryClient = useQueryClient();
  const [editingError, setEditingError] = useState<string | null>(null);
  const [focusedDayId, setFocusedDayId] = useState<string | null>(null);
  const [picker, setPicker] = useState<MealPlanPickerRequest | null>(null);
  const [searchText, setSearchText] = useState('');
  const debouncedSearch = useDebouncedValue(searchText);

  const mealEntries = useMemo(
    () =>
      plan.entries.filter(
        (entry): entry is Extract<MealPlanEntry, {type: 'meal'}> =>
          entry.type === 'meal',
      ),
    [plan.entries],
  );

  // Meal details for every meal entry: the member lists the DS
  // page renders (and the whole-object PUTs member edits are
  // built from) come from the meals API, not the plan detail.
  const mealDetailQueries = useQueries({
    queries: mealEntries.map(entry => ({
      queryKey: queryKeys.meal(entry.mealId),
      queryFn: () => api.meals.get(entry.mealId),
    })),
  });
  const mealDetailsByMealId = useMemo(() => {
    const byId = new Map<string, (typeof mealDetailQueries)[number]['data']>();
    mealEntries.forEach((entry, index) => {
      byId.set(entry.mealId, mealDetailQueries[index]?.data);
    });
    return byId;
  }, [mealEntries, mealDetailQueries]);

  const {data: meals = []} = useQuery({
    queryKey: queryKeys.meals(),
    queryFn: () => api.meals.list(),
    enabled: picker?.kind === 'meal',
  });

  const {data: searchedRecipes = [], isFetching: isSearching} = useQuery({
    ...recipeFormSearchQueryOptions(
      (params, signal) => api.recipes.list(params, signal),
      debouncedSearch,
    ),
    enabled: picker !== null && picker.kind !== 'meal' && debouncedSearch.trim().length > 0,
  });

  const invalidatePlan = (saved?: MealPlanDetail) => {
    if (saved) {
      queryClient.setQueryData(queryKeys.mealPlan(plan.id), saved);
    }
    void queryClient.invalidateQueries({queryKey: queryKeys.mealPlan(plan.id)});
    void queryClient.invalidateQueries({queryKey: queryKeys.mealPlans()});
  };

  // Undo snackbar (#777, tranche 1): a drag (moveEntry) or
  // delete captures the pre-mutation entry snapshot here; when
  // the save lands, the snapshot becomes the pending undo the
  // page renders as a snackbar. The capture rides a ref from
  // runPlanEdit to the mutation's onSuccess — a failed save
  // offers no undo, and a second mutation replaces (or, for a
  // non-undoable edit, clears) the pending one.
  // Each capture carries a monotonically increasing id (#930):
  // two captures can share the same message (the same entry moved
  // twice), so the message alone cannot identify a capture — the
  // auto-dismiss effect below keys on this id instead.
  const [pendingUndoCapture, setPendingUndoCapture] = useState<{
    undo: MealPlanUndo;
    captureId: number;
  } | null>(null);
  const pendingUndo = pendingUndoCapture?.undo ?? null;
  const pendingUndoCaptureIdRef = useRef(0);
  const setPendingUndo = (undo: MealPlanUndo | null) => {
    if (!undo) {
      setPendingUndoCapture(null);
      return;
    }
    pendingUndoCaptureIdRef.current += 1;
    setPendingUndoCapture({undo, captureId: pendingUndoCaptureIdRef.current});
  };
  const undoCaptureRef = useRef<MealPlanUndo | null>(null);

  const planMutation = useMutation({
    mutationFn: (edit: MealPlanEntryEdit) =>
      saveMealPlanEdit({
        plan,
        edit,
        put: (id, input) => api.mealPlans.put(id, input),
        refetch: id => api.mealPlans.get(id),
      }),
    onSuccess: saved => {
      setEditingError(null);
      setPendingUndo(undoCaptureRef.current);
      undoCaptureRef.current = null;
      invalidatePlan(saved);
    },
    onError: error => {
      undoCaptureRef.current = null;
      setEditingError(errorMessage(error));
      invalidatePlan();
    },
  });

  const undoMutation = useMutation({
    mutationFn: async (undo: MealPlanUndo): Promise<MealPlanDetail> => {
      // A meal-content drag undo (#931) also restores the
      // meals the drag wrote (and deletes a wrapped meal);
      // a plan-only undo is the original whole-plan restore.
      if (undo.meals?.length || undo.createdMealId) {
        const saved = await saveMealPlanDragUndo({
          plan,
          undo,
          putPlan: (id, input) => api.mealPlans.put(id, input),
          refetchPlan: id => api.mealPlans.get(id),
          putMeal: (id, input) => api.meals.put(id, input),
          refetchMeal: id => api.meals.get(id),
          deleteMeal: id => api.meals.delete(id),
        });
        return saved ?? plan;
      }
      return saveMealPlanUndo({
        plan,
        undo,
        put: (id, input) => api.mealPlans.put(id, input),
        refetch: id => api.mealPlans.get(id),
      });
    },
    onSuccess: (saved, undo) => {
      setEditingError(null);
      setPendingUndo(null);
      for (const meal of undo.meals ?? []) {
        void queryClient.invalidateQueries({queryKey: queryKeys.meal(meal.id)});
      }
      if (undo.meals?.length || undo.createdMealId) {
        void queryClient.invalidateQueries({queryKey: queryKeys.meals()});
      }
      invalidatePlan(saved);
    },
    onError: error => {
      setEditingError(errorMessage(error));
      invalidatePlan();
    },
  });

  const undoLastEdit = () => {
    if (pendingUndo) {
      undoMutation.mutate(pendingUndo);
    }
  };

  const dismissUndo = () => {
    setPendingUndo(null);
  };

  // Auto-dismiss (#777, tranche 1): the DS Snackbar is purely
  // presentational and runs no timer — its contract leaves the
  // lifecycle, including auto-dismiss timing, to the host's
  // pending-undo hook. A pending undo dismisses itself after
  // the snackbar window; a replaced undo restarts the window
  // even when its message is identical to the previous one
  // (#930) — the effect keys on the capture id, not the message.
  const pendingUndoCaptureId = pendingUndoCapture?.captureId;
  useEffect(() => {
    if (pendingUndoCaptureId === undefined) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setPendingUndoCapture(null);
    }, UNDO_SNACKBAR_AUTO_DISMISS_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [pendingUndoCaptureId]);

  const mealMutation = useMutation({
    mutationFn: (args: {
      mealId: string;
      buildInput: Parameters<typeof saveMealEdit>[0]['buildInput'];
    }) => {
      const meal = mealDetailsByMealId.get(args.mealId);
      if (!meal) {
        throw new Error('Meal is still loading');
      }
      return saveMealEdit({
        meal,
        buildInput: args.buildInput,
        put: (id, input) => api.meals.put(id, input),
        refetch: id => api.meals.get(id),
      });
    },
    onSuccess: (saved, args) => {
      setEditingError(null);
      // A meal-content edit is not captured as an undo, and it
      // invalidates a pending plan undo's snapshot (#777).
      setPendingUndo(null);
      queryClient.setQueryData(queryKeys.meal(args.mealId), saved);
      void queryClient.invalidateQueries({queryKey: queryKeys.meals()});
      // Member changes move the plan's nutrition and counts.
      invalidatePlan();
    },
    onError: error => {
      setEditingError(errorMessage(error));
    },
  });

  const runPlanEdit = (edit: MealPlanEntryEdit) => {
    setEditingError(null);
    // Capture BEFORE the mutation runs: the snapshot is the
    // plan's entries as they are now (#777, tranche 1).
    undoCaptureRef.current = captureMealPlanUndo(plan, edit);
    planMutation.mutate(edit);
  };

  // Drag-and-drop (#646, tranche 4): the page host's DndContext
  // reports raw drag ids; the shared client core resolves them
  // to one outcome. Plan-shaped outcomes ride the plan mutation
  // above; meal-content outcomes (a recipe entry joining a meal,
  // a member moving between meals, a member wrapping onto a day)
  // are multi-write meals-API flows, orchestrated here in an
  // order that never loses the dragged item: the destination
  // write lands before the source removal. Every completed drag
  // outcome is undoable (#931): meal-content outcomes capture
  // their pre-drag meal snapshots (see dragUndoCaptureRef).
  // Meal-content drag undo (#931): the drag mutation captures
  // the pre-drag meal snapshots (from the fresh meals it
  // fetches for the drag) into this ref before its first write;
  // onSuccess promotes the capture to the pending undo. A drag
  // that writes nothing (a stale outcome the guards drop)
  // leaves the ref null, so it offers no undo and clears any
  // pending one, exactly like a non-undoable edit.
  const dragUndoCaptureRef = useRef<MealPlanUndo | null>(null);

  const dragMutation = useMutation({
    mutationFn: async (
      outcome: Exclude<MealPlanDragOutcome, {kind: 'planEdit'}>,
    ): Promise<MealPlanDetail | null> => {
      dragUndoCaptureRef.current = null;
      if (outcome.kind === 'recipeEntryToMeal') {
        const recipeEntry = plan.entries.find(
          entry =>
            mealPlanEntryClientKey(entry) === outcome.entryClientKey &&
            entry.type === 'recipe',
        );
        const mealEntry = plan.entries.find(
          entry =>
            mealPlanEntryClientKey(entry) === outcome.mealEntryClientKey &&
            entry.type === 'meal',
        );
        if (!recipeEntry || recipeEntry.type !== 'recipe' || !mealEntry || mealEntry.type !== 'meal') {
          return null;
        }
        const freshMeal = await api.meals.get(mealEntry.mealId);
        dragUndoCaptureRef.current = captureMealPlanDragUndo({
          plan,
          outcome,
          meals: [freshMeal],
        });
        await saveMealEdit({
          meal: freshMeal,
          buildInput: meal =>
            buildMealInputWithAddedRecipe(meal, recipeEntry.recipeId, {
              servingsToCook: recipeEntry.servingsToCook,
              servingsToEat: recipeEntry.servingsToEat,
            }),
          put: (id, input) => api.meals.put(id, input),
          refetch: id => api.meals.get(id),
        });
        return saveMealPlanEdit({
          plan,
          edit: {type: 'delete', clientKey: outcome.entryClientKey},
          put: (id, input) => api.mealPlans.put(id, input),
          refetch: id => api.mealPlans.get(id),
        });
      }
      if (outcome.kind === 'memberMove') {
        const sourceEntry = plan.entries.find(
          entry =>
            mealPlanEntryClientKey(entry) === outcome.sourceEntryClientKey &&
            entry.type === 'meal',
        );
        const targetEntry = plan.entries.find(
          entry =>
            mealPlanEntryClientKey(entry) === outcome.targetEntryClientKey &&
            entry.type === 'meal',
        );
        if (!sourceEntry || sourceEntry.type !== 'meal' || !targetEntry || targetEntry.type !== 'meal') {
          return null;
        }
        const [source, target] = await Promise.all([
          api.meals.get(sourceEntry.mealId),
          api.meals.get(targetEntry.mealId),
        ]);
        const inputs = buildMealInputsForMemberMove(
          source,
          target,
          outcome.recipeId,
        );
        if (!inputs) {
          return null;
        }
        dragUndoCaptureRef.current = captureMealPlanDragUndo({
          plan,
          outcome,
          meals: [source, target],
        });
        await api.meals.put(target.id, inputs.targetInput);
        await api.meals.put(source.id, inputs.sourceInput);
        return null;
      }
      // memberToDay: wrap the member in a new meal on the day.
      const sourceEntry = plan.entries.find(
        entry =>
          mealPlanEntryClientKey(entry) === outcome.sourceEntryClientKey &&
          entry.type === 'meal',
      );
      if (!sourceEntry || sourceEntry.type !== 'meal') {
        return null;
      }
      const source = await api.meals.get(sourceEntry.mealId);
      const member = source.members.find(
        candidate => candidate.recipeId === outcome.recipeId,
      );
      if (!member) {
        return null;
      }
      const created = await api.meals.create(
        buildWrappedMealInput({
          title: member.title,
          member: {
            kind: 'recipe',
            recipeId: member.recipeId,
            servingsToCook: member.servingsToCook,
            servingsToEat: member.servingsToEat,
          },
        }),
      );
      dragUndoCaptureRef.current = captureMealPlanDragUndo({
        plan,
        outcome,
        meals: [source],
        createdMealId: created.id,
      });
      const savedPlan = await saveMealPlanEdit({
        plan,
        edit: {
          type: 'add',
          entry: {
            type: 'meal',
            id: '',
            mealId: created.id,
            sortOrder: plan.entries.length,
            quantity: 1,
            day: outcome.day,
            title: created.title,
            memberCount: created.members.length,
            recipeCount: created.members.length,
            nutrition: null,
          },
        },
        put: (id, input) => api.mealPlans.put(id, input),
        refetch: id => api.mealPlans.get(id),
      });
      await api.meals.put(
        source.id,
        buildMealInputWithoutMember(source, outcome.recipeId),
      );
      return savedPlan;
    },
    onSuccess: saved => {
      setEditingError(null);
      // Meal-content drag outcomes capture their undo from the
      // pre-drag meal snapshots (#931): a completed drag offers
      // it; a no-op drag captured nothing and clears any
      // pending undo, like a non-undoable edit.
      setPendingUndo(dragUndoCaptureRef.current);
      dragUndoCaptureRef.current = null;
      void queryClient.invalidateQueries({queryKey: queryKeys.meals()});
      invalidatePlan(saved ?? undefined);
    },
    onError: error => {
      dragUndoCaptureRef.current = null;
      setEditingError(errorMessage(error));
      invalidatePlan();
    },
  });

  const handleDragEnd = (activeId: string, overId: string | null) => {
    const outcome = mealPlanDragOutcomeForDragIds(
      plan.entries,
      activeId,
      overId,
    );
    if (!outcome) {
      return;
    }
    setEditingError(null);
    if (outcome.kind === 'planEdit') {
      // A plan-shaped drag is an undoable moveEntry edit (#777).
      runPlanEdit(outcome.edit);
    } else {
      dragMutation.mutate(outcome);
    }
  };

  // "Move to day…" picker (#646, tranche 4): the non-drag
  // alternative every drag action needs — the host renders the
  // picker panel; picking a day performs the same moveEntry edit
  // a day drop resolves to.
  const [isMovePickerOpen, setMovePickerOpen] = useState(false);
  const moveDays = useMemo(
    () => groupMealPlanEntriesByDay(plan).map(group => group.day),
    [plan],
  );
  const moveEntries = useMemo(
    () =>
      plan.entries.map(entry => ({
        clientKey: mealPlanEntryClientKey(entry),
        title: entry.title,
        day: entry.day ?? moveDays[0] ?? null,
      })),
    [plan, moveDays],
  );
  const moveEntryToDay = (clientKey: string, day: string) => {
    setMovePickerOpen(false);
    runPlanEdit({type: 'moveEntry', clientKey, targetDay: day});
  };

  const handlers = {
    onAddMealToDay: (day: {id: string}) => {
      setSearchText('');
      setPicker({kind: 'meal', day: day.id});
    },
    onAddRecipeToDay: (day: {id: string}) => {
      setSearchText('');
      setPicker({kind: 'recipe', day: day.id});
    },
    onAddRecipeToMeal: (entry: DsEntryLike) => {
      setSearchText('');
      setPicker({kind: 'recipeToMeal', mealId: entry.targetId, mealTitle: entry.title});
    },
    onDeleteEntry: (entry: DsEntryLike) => {
      runPlanEdit({type: 'delete', clientKey: entry.id});
    },
    onEntryQuantityChange: (entry: DsEntryLike, quantity: number) => {
      runPlanEdit({type: 'setQuantity', clientKey: entry.id, quantity});
    },
    onEntryServingsChange: (
      entry: DsEntryLike,
      servings: {servingsToCook: number; servingsToEat: number},
    ) => {
      runPlanEdit({type: 'setRecipeServings', clientKey: entry.id, ...servings});
    },
    onDeleteMember: (entry: DsEntryLike, member: DsMemberLike) => {
      if (!member.targetId) {
        return;
      }
      mealMutation.mutate({
        mealId: entry.targetId,
        buildInput: meal => buildMealInputWithoutMember(meal, member.targetId!),
      });
    },
    onMemberServingsChange: (
      entry: DsEntryLike,
      member: DsMemberLike,
      servings: {servingsToCook: number; servingsToEat: number},
    ) => {
      if (!member.targetId) {
        return;
      }
      mealMutation.mutate({
        mealId: entry.targetId,
        buildInput: meal =>
          buildMealInputWithMemberServings(meal, member.targetId!, servings),
      });
    },
    onFocusedDayChange: (dayId: string | null) => {
      setFocusedDayId(dayId);
    },
  };

  const pickerOptions: MealPlanPickerOption[] = useMemo(() => {
    if (!picker) {
      return [];
    }
    if (picker.kind === 'meal') {
      const query = searchText.trim().toLowerCase();
      return meals
        .filter(meal => !query || meal.title.toLowerCase().includes(query))
        .map(meal => ({kind: 'meal' as const, id: meal.id, title: meal.title}));
    }
    return searchedRecipes.map(recipe => ({
      kind: 'recipe' as const,
      id: recipe.id,
      title: recipe.title,
      servings: recipe.servings,
    }));
  }, [picker, meals, searchedRecipes, searchText]);

  const selectPickerOption = (option: MealPlanPickerOption) => {
    if (!picker) {
      return;
    }
    if (picker.kind === 'meal' && option.kind === 'meal') {
      const meal = meals.find(candidate => candidate.id === option.id);
      const entry: MealPlanEntry = {
        type: 'meal',
        id: '',
        mealId: option.id,
        sortOrder: plan.entries.length,
        quantity: 1,
        day: picker.day,
        title: option.title,
        memberCount: meal?.memberCount ?? 0,
        recipeCount: meal?.recipeCount ?? 0,
        nutrition: null,
      };
      runPlanEdit({type: 'add', entry});
    } else if (picker.kind === 'recipe' && option.kind === 'recipe') {
      const servings = option.servings ?? 1;
      const entry: MealPlanEntry = {
        type: 'recipe',
        id: '',
        recipeId: option.id,
        sortOrder: plan.entries.length,
        quantity: 1,
        day: picker.day,
        servingsToCook: servings,
        servingsToEat: servings,
        title: option.title,
        imageUrl: null,
        recipeServings: servings,
        accessLost: false,
        nutrition: null,
        satietyScore: null,
        nutritionStatus: null,
        calories: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
      };
      runPlanEdit({type: 'add', entry});
    } else if (picker.kind === 'recipeToMeal' && option.kind === 'recipe') {
      const servings = option.servings ?? 1;
      mealMutation.mutate({
        mealId: picker.mealId,
        buildInput: meal =>
          buildMealInputWithAddedRecipe(meal, option.id, {
            servingsToCook: servings,
            servingsToEat: servings,
          }),
      });
    }
    setPicker(null);
  };

  return {
    handlers,
    handleDragEnd,
    isMovePickerOpen,
    openMovePicker: () => {
      setMovePickerOpen(true);
    },
    closeMovePicker: () => {
      setMovePickerOpen(false);
    },
    moveDays,
    moveEntries,
    moveEntryToDay,
    editingError,
    pendingUndo,
    undoLastEdit,
    dismissUndo,
    focusedDayId,
    mealDetailsByMealId,
    isSaving:
      planMutation.isPending ||
      mealMutation.isPending ||
      dragMutation.isPending ||
      undoMutation.isPending,
    picker,
    closePicker: () => {
      setPicker(null);
    },
    searchText,
    setSearchText,
    isSearching,
    pickerOptions,
    selectPickerOption,
  };
};

export type MealPlanInlineEditing = ReturnType<typeof useMealPlanInlineEditing>;

