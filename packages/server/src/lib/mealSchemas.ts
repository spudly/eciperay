import {z} from 'zod';

export const AiStepTimingResponseSchema = z.array(
  z.object({
    stepNumber: z.number().int().positive(),
    durationMin: z.number().int().nonnegative(),
  }),
);

export const MealInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(4000).nullish(),
    // Optimistic-concurrency token for PUT (#384): the `updatedAt` from the
    // client's read. Ignored on POST; on PUT a stale token fails with 409.
    expectedUpdatedAt: z.string().trim().min(1).optional(),
    // A meal needs at least one member of either kind (#362): recipes are
    // no longer required on their own now that direct ingredients exist.
    recipes: z
      .array(
        z.object({
          recipeId: z.uuid(),
          servingsToCook: z.number().int().nonnegative().optional(),
          servingsToEat: z.number().nonnegative().optional(),
          // Legacy pre-#363 alias for servingsToCook: accepted so an
          // older client payload is not silently stripped by Zod; the
          // save layer uses it only when servingsToCook is absent.
          servings: z.number().int().nonnegative().optional(),
        }),
      )
      .default([]),
    // Direct ingredients (#362): one-off entries stored on the meal.
    // Nutrition is estimated server-side at save time — clients never
    // send nutrition values for an entry. Capped at 50 (#432): every
    // entry costs one AI nutrition estimate at save time, so an
    // unbounded list would let one request fan out into unbounded
    // sequential estimation calls. Deliberately NO default: an omitted
    // list must stay distinguishable from an explicitly empty one —
    // on PUT an omitted list preserves the stored rows (see
    // replaceMeal), while a sent list, [] included, replaces them.
    ingredients: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(200),
          quantity: z.number().positive().nullish(),
          unit: z.string().trim().min(1).max(50).nullish(),
          servingsToCook: z.number().int().nonnegative().optional(),
          servingsToEat: z.number().nonnegative().optional(),
          // Legacy pre-#363 alias for servingsToCook (see recipes).
          servings: z.number().int().nonnegative().optional(),
        }),
      )
      .max(50)
      .optional(),
  })
  .refine(
    data =>
      // When ingredients are omitted the at-least-one-member rule
      // cannot be judged here (a PUT may be preserving stored direct
      // ingredients), so it defers to the save layer, which validates
      // it against the stored rows; see saveMeal.
      data.ingredients === undefined ||
      data.recipes.length + data.ingredients.length >= 1,
    {
      message: 'A meal must contain at least one recipe or ingredient',
      path: ['recipes'],
    },
  );

const isLeapYear = (year: number): boolean =>
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

const daysInMonth = (year: number, month: number): number => {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
};

/**
 * True when a `YYYY-MM-DD` string names a date that actually exists on the
 * calendar. The format check alone accepts impossible dates such as 2026-02-31,
 * which the Postgres `date` columns for a plan's starts_on / ends_on reject at
 * insert time — surfacing as a 500 instead of a 400 (#335).
 */
const isCalendarDate = (value: string): boolean => {
  // Bail before splitting anything that is not exactly YYYY-MM-DD:
  // this refine also runs on values the format regex already rejected
  // (Zod collects issues from every check), and splitting an unbounded
  // string would allocate in proportion to the request body.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  // The format check above guarantees exactly YYYY-MM-DD, so the three
  // fields sit at fixed offsets and always parse to numbers.
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  // Year zero does not exist in the Postgres `date` type, so 0000-01-01
  // would pass the calendar math and still fail at insert time.
  if (year < 1 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= daysInMonth(year, month);
};

const MealPlanDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isCalendarDate, {message: 'Must be a real calendar date'});

export const MealPlanEntryInputSchema = z.union([
  z.object({
    mealId: z.uuid(),
    quantity: z.number().int().positive().optional(),
    // Optional day assignment (#539): a real calendar date, or null /
    // omitted for no day (the host's fallback grouping applies).
    day: MealPlanDateSchema.nullish(),
  }),
  z.object({
    recipeId: z.uuid(),
    servingsToCook: z.number().int().nonnegative().optional(),
    servingsToEat: z.number().nonnegative().optional(),
    // Legacy pre-#363 alias for servingsToCook (see MealInputSchema).
    servings: z.number().int().nonnegative().optional(),
    quantity: z.number().int().positive().optional(),
    // Optional day assignment (#539), as on the meal variant.
    day: MealPlanDateSchema.nullish(),
  }),
]);

export const MealPlanInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(4000).nullish(),
    // Optimistic-concurrency token for PUT (#384): see MealInputSchema.
    expectedUpdatedAt: z.string().trim().min(1).optional(),
    startsOn: MealPlanDateSchema.nullish(),
    endsOn: MealPlanDateSchema.nullish(),
    // Empty plans are valid since #646 tranche 1: the plan form is
    // details-only, creating a plan saves it empty, and entries are
    // added afterwards on the plan's view page (inline editing also
    // PUTs through this schema, including deleting the last entry).
    entries: z.array(MealPlanEntryInputSchema),
  })
  .refine(
    data =>
      !data.startsOn ||
      !data.endsOn ||
      !isCalendarDate(data.startsOn) ||
      !isCalendarDate(data.endsOn) ||
      data.endsOn >= data.startsOn,
    {message: 'endsOn must be on or after startsOn', path: ['endsOn']},
  );

const NUTRITION_GOAL_RANGE_FIELDS = [
  ['caloriesMin', 'caloriesMax', 'calories'],
  ['proteinGMin', 'proteinGMax', 'proteinG'],
  ['carbsGMin', 'carbsGMax', 'carbsG'],
  ['fatGMin', 'fatGMax', 'fatG'],
  ['satietyScoreMin', 'satietyScoreMax', 'satietyScore'],
] as const;

export const NutritionGoalsSchema = z
  .object({
    caloriesMin: z.number().nonnegative().nullable(),
    caloriesMax: z.number().nonnegative().nullable(),
    proteinGMin: z.number().nonnegative().nullable(),
    proteinGMax: z.number().nonnegative().nullable(),
    carbsGMin: z.number().nonnegative().nullable(),
    carbsGMax: z.number().nonnegative().nullable(),
    fatGMin: z.number().nonnegative().nullable(),
    fatGMax: z.number().nonnegative().nullable(),
    satietyScoreMin: z.number().int().min(0).max(100).nullable(),
    satietyScoreMax: z.number().int().min(0).max(100).nullable(),
  })
  .superRefine((goals, ctx) => {
    for (const [minField, maxField, label] of NUTRITION_GOAL_RANGE_FIELDS) {
      const min = goals[minField];
      const max = goals[maxField];
      if (min !== null && max !== null && min > max) {
        ctx.addIssue({
          code: 'custom',
          message: `${label} min must be less than or equal to ${label} max`,
          path: [maxField],
        });
      }
    }
  });
