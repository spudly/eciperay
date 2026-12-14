/* eslint-disable max-lines -- one page's story/test fixture set is one cohesive unit; splitting it across files would scatter the fixtures reviewers browse together (as in the DS original, #902 T4) */
import type {
  MealPlanDetailPageDay,
  MealPlanDetailPageEntry,
  MealPlanDetailPageNutritionGoals,
  MealPlanDetailPageProps,
  MealPlanDetailPageWeeklyTotals,
} from './MealPlanDetailPage.js';

/**
 * The ready-state props of the page, taken from the props union — the DS page's
 * ready member is not a package root export under its own name in the pinned
 * @spudly/ui. The shared prop sets below omit `entries`: each story or test
 * supplies the entry list it exercises.
 */
type MealPlanDetailReadyProps = Omit<
  Exclude<MealPlanDetailPageProps, {state: 'loading'}>,
  'entries'
>;

// Mirrors the app's screen fixture shape: one meal entry, one
// recipe entry with nutrition, and one shared recipe whose
// access was lost (disabled, "(unavailable)").
const entries: MealPlanDetailPageEntry[] = [
  {
    id: 'entry-sunday-dinner',
    kind: 'meal',
    targetId: 'meal-sunday-dinner',
    href: '/meals/meal-sunday-dinner',
    title: 'Sunday Dinner',
    subtitle: 'Qty 1 · 3 recipes',
  },
  {
    id: 'entry-test-recipe',
    kind: 'recipe',
    targetId: 'recipe-test',
    href: '/recipes/recipe-test',
    title: 'Test Recipe',
    subtitle: 'Qty 1 · 4 servings · 520 cal · Protein 32 g',
  },
  {
    id: 'entry-shared-pasta',
    kind: 'recipe',
    targetId: 'recipe-pasta',
    href: '/recipes/recipe-pasta',
    title: 'Shared Pasta Bake',
    subtitle: 'Qty 2 · 6 servings',
    isUnavailable: true,
  },
];

const goals: MealPlanDetailPageNutritionGoals = {
  rows: [
    {label: 'Calories', valueLabel: '1850 / 2000 · On track'},
    {label: 'Protein', valueLabel: '118 / 120 · On track'},
    {label: 'Satiety', valueLabel: '62 / 60 · Above goal'},
  ],
};

// The #414 band's fixture: weekly totals and per-day averages
// for the plan's nutrition fields, as the app composes them
// from servings eaten (averages over the days with entries).
const weeklyTotals: MealPlanDetailPageWeeklyTotals = {
  totals: [
    {label: 'Calories', valueLabel: '12,950 cal'},
    {label: 'Protein', valueLabel: '826 g'},
    {label: 'Fiber', valueLabel: '154 g'},
  ],
  averages: [
    {label: 'Calories', valueLabel: '1,850 cal / day'},
    {label: 'Protein', valueLabel: '118 g / day'},
    {label: 'Fiber', valueLabel: '22 g / day'},
  ],
};

// The #660 week view's fixture: the host groups the plan's
// entries by day and computes each day's totals from servings
// eaten, as pre-labelled rows plus the day's satiety label.
const weekDays: MealPlanDetailPageDay[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
].map((label, index) => ({
  id: `day-${label.toLowerCase()}`,
  label,
  dateLabel: `2026-10-${19 + index}`,
  entries: entries.slice(0, (index % 3) + 1),
  dailyTotals: [
    {label: 'Calories', valueLabel: '1,850 cal'},
    {label: 'Protein', valueLabel: '118 g'},
    {label: 'Carbs', valueLabel: '190 g'},
    {label: 'Fat', valueLabel: '62 g'},
  ],
  satietyLabel: '62',
}));

// The editable week view's entries (#646 tranche 1): the meal
// entry renders its members with servings steppers under the
// shared-meal note; the recipe entry carries quantity and
// servings steppers.
const editableEntries: MealPlanDetailPageEntry[] = [
  {
    id: 'entry-sunday-dinner',
    kind: 'meal',
    targetId: 'meal-sunday-dinner',
    href: '/meals/meal-sunday-dinner',
    title: 'Sunday Dinner',
    subtitle: 'Qty 1 · 3 recipes',
    quantity: 1,
    sharedMealNote: "Editing this meal updates it everywhere it's used.",
    members: [
      {
        id: 'recipe:recipe-roast',
        targetId: 'recipe-roast',
        href: '/recipes/recipe-roast',
        title: 'Herb Roast Chicken',
        subtitle: 'Servings to cook: 4 · Servings to eat: 4',
        servingsToCook: 4,
        servingsToEat: 4,
      },
      {
        id: 'recipe:recipe-salad',
        targetId: 'recipe-salad',
        href: '/recipes/recipe-salad',
        title: 'Garden Salad',
        subtitle: 'Servings to cook: 4 · Servings to eat: 2',
        servingsToCook: 4,
        servingsToEat: 2,
      },
    ],
  },
  {
    id: 'entry-test-recipe',
    kind: 'recipe',
    targetId: 'recipe-test',
    href: '/recipes/recipe-test',
    title: 'Test Recipe',
    subtitle: 'Qty 1 · Servings to cook: 4 · Servings to eat: 4',
    quantity: 1,
    servingsToCook: 4,
    servingsToEat: 4,
  },
];

/**
 * Story/test fixtures for the migrated MealPlanDetailPage (#1012), adapted from
 * spudly/design-system `main`
 * (src/pages/eciperay/MealPlanDetailPage.stories.tsx, where they are written
 * out inline beside the stories): entry subtitles (quantity · members/servings
 * · nutrition), the goal rows' value labels, and the date range are
 * pre-composed strings, as the app hosts compose them in production.
 */
export const mealPlanDetailFixture: {
  entries: MealPlanDetailPageEntry[];
  goals: MealPlanDetailPageNutritionGoals;
  weeklyTotals: MealPlanDetailPageWeeklyTotals;
  weekDays: MealPlanDetailPageDay[];
  editableEntries: MealPlanDetailPageEntry[];
  weekProps: MealPlanDetailReadyProps;
  weekShellProps: MealPlanDetailReadyProps;
  monthProps: MealPlanDetailReadyProps;
} = {
  entries,
  goals,
  weeklyTotals,
  weekDays,
  editableEntries,
  // Shared "This week" plan props for the stories (#979
  // tranche 2).
  weekProps: {
    state: 'ready',
    title: 'This week',
    notes: 'Family dinners — keep weeknights simple.',
    dateRangeLabel: '2026-10-19 – 2026-10-25',
    nutritionLabel: '2,140 cal · Protein 118 g',
    nutritionGoals: goals,
    goalsHref: '/meal-plans/this-week/goals',
    shoppingListHref: '/meal-plans/this-week/shopping-list',
    editHref: '/meal-plans/this-week/edit',
  },
  // The week shell without the meta bands (day/drag stories).
  weekShellProps: {
    state: 'ready',
    title: 'This week',
    dateRangeLabel: '2026-10-19 – 2026-10-25',
    shoppingListHref: '/meal-plans/this-week/shopping-list',
    editHref: '/meal-plans/this-week/edit',
  },
  // Shared "October plan" month props for the stories (#979
  // tranche 2).
  monthProps: {
    state: 'ready',
    title: 'October plan',
    dateRangeLabel: '2026-10-01 – 2026-10-31',
    shoppingListHref: '/meal-plans/october/shopping-list',
    editHref: '/meal-plans/october/edit',
  },
};
