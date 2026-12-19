import type {MealPlanDetail} from '@eciperay/types';
import type {Meta, StoryObj} from '@storybook/react-native';

import {MealPlanDetailView} from './MealPlanDetailView';

/**
 * Stories for MealPlanDetailView (#1128 tranche 5 backfill): the
 * meal plan detail screen's view maps the plan to the design
 * system's MealPlanDetailPage — meta, nutrition goals, and the
 * entry list — with navigation crossing as hrefs. The story
 * passes a fixture plan in the host test's shape and inert
 * href builders, so the ready state renders with no network
 * work; the mapping stays covered by the host's tests.
 */
const meta: Meta<typeof MealPlanDetailView> = {
  title: 'Hosts/Native/MealPlanDetailView',
  component: MealPlanDetailView,
};

export default meta;
type Story = StoryObj<typeof MealPlanDetailView>;

const storyPlan: MealPlanDetail = {
  id: 'plan-1',
  userId: 'user-1',
  title: 'This week',
  notes: 'Use up the spinach',
  startsOn: '2026-10-19',
  endsOn: '2026-10-25',
  entryCount: 2,
  nutrition: {
    calories: 500,
    proteinG: 30,
    carbsG: 40,
    fatG: 10,
    fiberG: 5,
    sugarG: 8,
    sodiumMg: 900,
    preparedWeightG: 800,
    satietyScore: 50,
    status: 'ready',
    perDay: null,
  },
  goalProgress: null,
  createdAt: '2026-10-18T00:00:00.000Z',
  updatedAt: '2026-10-18T00:00:00.000Z',
  entries: [
    {
      type: 'meal',
      id: 'entry-meal',
      mealId: 'meal-1',
      sortOrder: 0,
      quantity: 2,
      day: null,
      title: 'Sunday Dinner',
      memberCount: 4,
      recipeCount: 3,
      nutrition: {
        calories: 300,
        proteinG: 20,
        carbsG: 40,
        fatG: 10,
        fiberG: 5,
        sugarG: 8,
        sodiumMg: 900,
        preparedWeightG: 800,
        satietyScore: null,
        status: 'ready',
      },
    },
    {
      type: 'recipe',
      id: 'entry-recipe',
      recipeId: 'recipe-1',
      sortOrder: 1,
      quantity: 1,
      day: null,
      servingsToCook: 4,
      servingsToEat: 4,
      title: 'Test Recipe',
      imageUrl: null,
      recipeServings: 4,
      accessLost: false,
      nutrition: null,
      satietyScore: null,
      nutritionStatus: null,
      calories: null,
      proteinG: null,
      carbsG: null,
      fatG: null,
    },
  ],
};

export const Ready: Story = {
  args: {
    plan: storyPlan,
    editHref: 'app://meal-plans/plan-1/edit',
    shoppingListHref: 'app://meal-plans/plan-1/shopping-list',
    goalsHref: 'app://profile',
    entryHref: (kind, targetId) => `app://${kind}/${targetId}`,
  },
};
