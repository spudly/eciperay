import type {MealInput} from '@eciperay/types';

/** The sole member a drop-on-a-day wrap creates a meal from. */
export type MealPlanWrappedMember =
  | {
      kind: 'recipe';
      recipeId: string;
      servingsToCook: number;
      servingsToEat: number;
    }
  | {
      kind: 'ingredient';
      name: string;
      quantity: number | null;
      unit: string | null;
      servingsToCook: number;
      servingsToEat: number;
    };

/**
 * Build the POST /meals input for the drop-on-a-day wrap
 * (#646, tranche 4): a recipe or direct ingredient dropped
 * directly onto a day (not onto a meal) is wrapped in a NEW
 * meal with that item as its sole member. The host POSTs this
 * input, then adds the created meal to the plan on that day
 * (a second write — a plan `add` edit through
 * `saveMealPlanEdit`). The meal's title is the dropped item's
 * title/name, composed by the host.
 */
export const buildWrappedMealInput = (args: {
  title: string;
  member: MealPlanWrappedMember;
}): MealInput => {
  // A create carries no expectedUpdatedAt (there is no prior
  // version to conflict with).
  const base: MealInput = {title: args.title, notes: null, recipes: [], ingredients: []};
  if (args.member.kind === 'recipe') {
    return {
      ...base,
      recipes: [
        {
          recipeId: args.member.recipeId,
          servingsToCook: args.member.servingsToCook,
          servingsToEat: args.member.servingsToEat,
        },
      ],
    };
  }
  return {
    ...base,
    ingredients: [
      {
        name: args.member.name,
        quantity: args.member.quantity,
        unit: args.member.unit,
        servingsToCook: args.member.servingsToCook,
        servingsToEat: args.member.servingsToEat,
      },
    ],
  };
};
