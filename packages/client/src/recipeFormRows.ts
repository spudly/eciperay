import type {
  IngredientInput,
  InstructionInput,
  RecipeInput,
} from '@eciperay/types';

import {createFormRowKey} from './createFormRowKey.js';

export type FormIngredientRow = IngredientInput & {key: string};
export type FormInstructionRow = InstructionInput & {key: string};

type IngredientWithOptionalKey = IngredientInput & {key?: string};
type InstructionWithOptionalKey = InstructionInput & {key?: string};

export type RecipeFormInitial = Omit<
  RecipeInput,
  'ingredients' | 'instructions'
> & {
  ingredients: IngredientWithOptionalKey[];
  instructions: InstructionWithOptionalKey[];
};

export const ensureIngredientRowKeys = (
  ingredients: IngredientWithOptionalKey[],
): FormIngredientRow[] =>
  ingredients.map(ingredient => ({
    ...ingredient,
    key: ingredient.key ?? createFormRowKey(),
  }));

export const ensureInstructionRowKeys = (
  instructions: InstructionWithOptionalKey[],
): FormInstructionRow[] =>
  instructions.map(instruction => ({
    ...instruction,
    key: instruction.key ?? createFormRowKey(),
  }));

const stripRowKey = <T extends {key: string}>(row: T): Omit<T, 'key'> => {
  const {key, ...rest} = row;
  return rest;
};

export const toRecipeInputIngredients = (
  ingredients: FormIngredientRow[],
): IngredientInput[] =>
  ingredients.map((ingredient, index) => ({
    ...stripRowKey(ingredient),
    sortOrder: index,
  }));

/** A recipe the editor's component picker can offer (#1063 tranche 2). */
export type ComponentRecipeCandidate = {
  id: string;
  title: string;
  servings: number;
};

/**
 * Builds the form row for a component reference (#1063 tranche 2,
 * revised plan §3): the row's quantity IS its reference servings, its
 * unit is null, and its name snapshots the component's title — the
 * exact storage shape the server normalizes to on save, so a row the
 * picker creates round-trips without the server having to repair it.
 */
export const createComponentReferenceRow = (
  component: ComponentRecipeCandidate,
  referenceServings: number,
  sortOrder: number,
): FormIngredientRow => ({
  key: createFormRowKey(),
  sortOrder,
  kind: 'recipe',
  name: component.title,
  quantity: referenceServings,
  unit: null,
  notes: null,
  isOptional: false,
  componentRecipeId: component.id,
});

/**
 * Picker candidates for the recipe being edited (#1063 tranche 2):
 * title search over the owner's recipes plus public recipes (the
 * caller supplies that readable set — decided 4a), excluding the
 * recipe being edited itself, since a self-reference is a cycle the
 * server would reject. Transitive cycles stay the server's call: the
 * picker cannot see the whole graph, and the save-time check is
 * authoritative.
 */
export const filterComponentRecipeCandidates = (
  candidates: readonly ComponentRecipeCandidate[],
  opts: {excludeRecipeId?: string | null; query?: string},
): ComponentRecipeCandidate[] => {
  const needle = (opts.query ?? '').trim().toLowerCase();
  return candidates.filter(candidate => {
    if (opts.excludeRecipeId && candidate.id === opts.excludeRecipeId) {
      return false;
    }
    return needle === '' || candidate.title.toLowerCase().includes(needle);
  });
};

export const toRecipeInputInstructions = (
  instructions: FormInstructionRow[],
): InstructionInput[] =>
  instructions.map((instruction, index) => ({
    ...stripRowKey(instruction),
    stepNumber: index + 1,
  }));
