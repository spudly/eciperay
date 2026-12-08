import {useMemo} from 'react';

import {
  useKnownMealPlanOptions,
  useMealPlanEntryOptions,
  type MealPlanEditFormArgs,
} from './mealPlanEditFormOptions.js';
import {buildMealPlanInputFromForm} from './mealUiHelpers.js';
import {
  mealPlanEntryToggleResult,
  type MealPlanEditRecipeOption,
} from './mealPlanFormHelpers.js';
import type {MealPlanFormEntryOption} from './ui/mealViewComponents.js';
import {useMealPlanEditFormFields} from './useMealPlanEditFormFields.js';

export {type MealPlanEditRecipeOption} from './mealPlanFormHelpers.js';

type MealPlanEditFormFields = ReturnType<typeof useMealPlanEditFormFields>;

const applyMealPlanEntryToggle = (
  fields: MealPlanEditFormFields,
  recipes: MealPlanEditRecipeOption[],
  key: string,
) => {
  const next = mealPlanEntryToggleResult({
    key,
    previous: fields.selectedKeys,
    quantityByKey: fields.quantityByKey,
    servingsByRecipeId: fields.servingsByRecipeId,
    servingsToEatByRecipeId: fields.servingsToEatByRecipeId,
    recipes,
  });
  fields.setSelectedKeys(next.selectedKeys);
  fields.setQuantityByKey(next.quantityByKey);
  fields.setServingsByRecipeId(next.servingsByRecipeId);
  fields.setServingsToEatByRecipeId(next.servingsToEatByRecipeId);
};

const buildMealPlanInput = (fields: MealPlanEditFormFields) =>
  buildMealPlanInputFromForm({
    title: fields.title,
    notes: fields.notes,
    startsOn: fields.startsOn,
    endsOn: fields.endsOn,
    selectedKeys: fields.selectedKeys,
    quantityByKey: fields.quantityByKey,
    servingsByRecipeId: fields.servingsByRecipeId,
    servingsToEatByRecipeId: fields.servingsToEatByRecipeId,
    dayByKey: fields.dayByKey,
  });

const createMealPlanEditFormActions = (
  fields: MealPlanEditFormFields,
  recipes: MealPlanEditRecipeOption[],
) => {
  const applyToggle = (key: string) => {
    applyMealPlanEntryToggle(fields, recipes, key);
  };
  return {
    // The autocomplete contract (#359): selecting a result adds it (a
    // result that is already selected is not offered again, and selecting
    // must never toggle a selection off), removing a selected entry takes
    // it out. Both ride the toggle computation in the matching direction.
    handleSelectEntry: (key: string) => {
      if (!fields.selectedKeys.includes(key)) {
        applyToggle(key);
      }
    },
    handleRemoveEntry: (key: string) => {
      if (fields.selectedKeys.includes(key)) {
        applyToggle(key);
      }
    },
    buildInput: () => buildMealPlanInput(fields),
  };
};

const useSelectedMealPlanEntries = (
  selectedKeys: string[],
  knownOptions: Map<string, MealPlanFormEntryOption>,
) =>
  // Selected entries as their own view-models, in selection order.
  useMemo(
    () =>
      selectedKeys
        .map(key => knownOptions.get(key))
        .filter(option => option !== undefined),
    [knownOptions, selectedKeys],
  );

type MealPlanEditFormPropsArgs = {
  fields: MealPlanEditFormFields;
  entryOptions: MealPlanFormEntryOption[];
  selectedEntries: MealPlanFormEntryOption[];
  actions: ReturnType<typeof createMealPlanEditFormActions>;
};

const buildMealPlanEditFormProps = (args: MealPlanEditFormPropsArgs) => {
  const {fields, entryOptions, selectedEntries, actions} = args;
  return {
    title: fields.title,
    notes: fields.notes,
    startsOn: fields.startsOn,
    endsOn: fields.endsOn,
    selectedKeys: fields.selectedKeys,
    entryOptions,
    selectedEntries,
    quantityByKey: fields.quantityByKey,
    servingsByRecipeId: fields.servingsByRecipeId,
    servingsToEatByRecipeId: fields.servingsToEatByRecipeId,
    dayByKey: fields.dayByKey,
    setTitle: fields.setTitle,
    setNotes: fields.setNotes,
    setStartsOn: fields.setStartsOn,
    setEndsOn: fields.setEndsOn,
    handleSelectEntry: actions.handleSelectEntry,
    handleRemoveEntry: actions.handleRemoveEntry,
    setQuantityByKey: fields.setQuantityByKey,
    setServingsByRecipeId: fields.setServingsByRecipeId,
    setServingsToEatByRecipeId: fields.setServingsToEatByRecipeId,
    setDayByKey: fields.setDayByKey,
    buildInput: actions.buildInput,
  };
};

export const useMealPlanEditForm = (args: MealPlanEditFormArgs) => {
  const fields = useMealPlanEditFormFields(args.plan);
  const entryOptions = useMealPlanEntryOptions(args);
  const knownOptions = useKnownMealPlanOptions(args);
  const selectedEntries = useSelectedMealPlanEntries(
    fields.selectedKeys,
    knownOptions,
  );
  const actions = createMealPlanEditFormActions(fields, args.recipes);
  return buildMealPlanEditFormProps({
    fields,
    entryOptions,
    selectedEntries,
    actions,
  });
};
