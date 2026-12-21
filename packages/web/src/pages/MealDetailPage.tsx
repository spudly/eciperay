import {
  buildRecipePath,
  formatSimpleNutrition,
  MealDetailPage as MealDetailPageView,
  netCarbsG,
  queryKeys,
} from '@eciperay/client';
import type {MealDetail, RecipeNutritionSummary} from '@eciperay/types';
import type {I18n} from '@lingui/core';
import {useLingui} from '@lingui/react';
import {
  QueryErrorResetBoundary,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense} from 'react';
import {useParams} from 'react-router-dom';

import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {RouteErrorView} from '../components/RouteErrorView.js';
import {eciperay} from '../lib/api.js';

/**
 * One member row's nutrition line, composed host-side for the DS page: the
 * calories / protein / carbs / fat / satiety parts the retired web view
 * rendered inline. The string crosses the @spudly/ui/pages boundary
 * pre-composed inside the member subtitle (the RecipesPage subtitle precedent):
 * the rounding is the host's, so the page only renders it. Mirrors the app
 * screen's composition.
 */
const formatMemberNutrition = (
  i18n: I18n,
  summary: RecipeNutritionSummary,
  scale = 1,
): string | null => {
  const parts: string[] = [];
  if (summary.calories !== null) {
    parts.push(
      i18n._({
        id: 'mealDetail.nutritionCalories',
        message: '{value} cal',
        values: {value: Math.round(summary.calories * scale)},
      }),
    );
  }
  if (summary.proteinG !== null) {
    parts.push(
      i18n._({
        id: 'mealDetail.nutritionProtein',
        message: '{value}g protein',
        values: {value: Math.round(summary.proteinG * scale)},
      }),
    );
  }
  if (summary.carbsG !== null) {
    parts.push(
      i18n._({
        id: 'mealDetail.nutritionCarbs',
        message: '{value}g carbs',
        values: {value: Math.round(summary.carbsG * scale)},
      }),
    );
    // Net carbs beside total carbs (#613); omitted when fiber is unknown.
    const net = netCarbsG(summary);
    if (net !== null) {
      parts.push(
        i18n._({
          id: 'mealDetail.nutritionNetCarbs',
          message: '{value}g net carbs',
          values: {value: Math.round(net * scale)},
        }),
      );
    }
  }
  if (summary.fatG !== null) {
    parts.push(
      i18n._({
        id: 'mealDetail.nutritionFat',
        message: '{value}g fat',
        values: {value: Math.round(summary.fatG * scale)},
      }),
    );
  }
  if (summary.satietyScore !== null) {
    parts.push(
      i18n._({
        id: 'mealDetail.nutritionSatiety',
        message: 'satiety {value}',
        values: {value: Math.round(summary.satietyScore)},
      }),
    );
  }
  return parts.length > 0 ? parts.join(' · ') : null;
};

const servingsLabel = (
  i18n: I18n,
  servingsToCook: number,
  servingsToEat: number,
): string =>
  i18n._({
    id: 'mealDetail.servingsLabel',
    message: 'Servings to cook: {cook} · Servings to eat: {eat}',
    values: {cook: servingsToCook, eat: servingsToEat},
  });

// The meals route answers a missing meal with 404 and
// `{error: 'Meal not found'}`, which the API client throws as that
// message (a body without an `error` field falls back to
// `API error <status>:`); either shape reads as not found.
const isMealNotFoundError = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message === 'Meal not found' ||
    error.message.startsWith('API error 404'));

type MealDetailViewProps = {
  meal: MealDetail | null;
  mealId: string;
  loading: boolean;
};

/**
 * The meal detail view itself: copy and member/ingredient mappings
 * over already-loaded data. The data arrives from the suspense
 * content component below (or, while the read is in flight, from
 * the Suspense fallback's empty + loading stand-in), so this
 * component owns no reads.
 */
const MealDetailView = ({meal, mealId, loading}: MealDetailViewProps) => {
  const {i18n} = useLingui();

  return (
    <MealDetailPageView
      loading={loading}
      title={meal?.title ?? ''}
      notes={meal?.notes}
      nutritionLabel={meal ? formatSimpleNutrition(meal.nutrition) : null}
      members={(meal?.members ?? []).map(member => ({
            recipeId: member.recipeId,
            href: buildRecipePath({id: member.recipeId, title: member.title}),
            title: member.title,
            subtitle: `${servingsLabel(i18n, member.servingsToCook, member.servingsToEat)}${
              formatMemberNutrition(i18n, member)
                ? ` · ${formatMemberNutrition(i18n, member)}`
                : ''
            }`,
            isUnavailable: member.accessLost,
          }))}
      ingredients={(meal?.ingredients ?? []).map((ingredient, index) => {
            // A direct ingredient's stored nutrition is per serving, so
            // its row shows the entry's total contribution (scaled by
            // its servings), like each member recipe's row.
            const quantityLabel =
              ingredient.quantity === null
                ? null
                : `${ingredient.quantity}${
                    ingredient.unit ? ` ${ingredient.unit}` : ''
                  }`;
            // The row's nutrition is what the owner eats (#363): the
            // per-serving macros scale by servings-to-eat.
            const nutritionLabel = formatMemberNutrition(
              i18n,
              ingredient,
              ingredient.servingsToEat,
            );
            return {
              id: `ingredient-${ingredient.sortOrder}-${index}`,
              name: ingredient.name,
              subtitle: [
                quantityLabel,
                servingsLabel(
                  i18n,
                  ingredient.servingsToCook,
                  ingredient.servingsToEat,
                ),
                nutritionLabel,
              ]
                .filter(Boolean)
                .join(' · '),
            };
          })}
      cookHref={`/meals/${mealId}/cook`}
      editHref={`/meals/${mealId}/edit`}
    />
  );
};

type MealDetailContentProps = {
  mealId: string;
};

/**
 * The meal detail section (#1229 tranche 6): the meal read,
 * converted to `useSuspenseQuery`. The old `enabled: mealId.length
 * > 0` gate is restructured, not swapped: the host renders this
 * content component only when the route carries a meal id (a
 * conditionally rendered child), so the hook itself is ungated. A
 * failure throws to the section's QueryErrorBoundary in the host
 * instead of the old error-state branches — the boundary's fallback
 * reads the failed query's error off the query cache (the
 * ShoppingListPage `getQueryState` precedent) so a 404 still
 * renders the not-found view while any other failure renders the
 * generic error view with a retry, and a refetch failure wins over
 * a cached meal exactly as the old settled-error branches did.
 */
const MealDetailContent = ({mealId}: MealDetailContentProps) => {
  const {data: meal} = useSuspenseQuery({
    queryKey: queryKeys.meal(mealId),
    queryFn: () => eciperay.meals.get(mealId),
  });

  // A suspense query keeps rendering its cached meal when a
  // background refetch fails, but the pre-conversion page let a
  // settled refetch error win over the cached meal (a meal deleted
  // elsewhere must not keep rendering from cache). A disabled
  // observer on the same key fetches nothing itself; it only
  // surfaces the shared query's settled error, which is thrown to
  // the same boundary so the fallback's not-found distinction
  // applies to refetch failures too.
  const {error: refetchError} = useQuery({
    queryKey: queryKeys.meal(mealId),
    queryFn: () => eciperay.meals.get(mealId),
    enabled: false,
  });
  if (refetchError) {
    throw refetchError;
  }

  // A settled query with no meal and no error means the meal does
  // not exist (deleted or a bad link): show a not-found state
  // instead of gating on `!meal` forever, which left the page on
  // the loading skeleton indefinitely (#356).
  if (!meal) {
    return <RouteErrorView isNotFound />;
  }

  return <MealDetailView meal={meal} mealId={mealId} loading={false} />;
};

export const MealDetailPage = () => {
  const {mealId = ''} = useParams();
  const queryClient = useQueryClient();

  // No meal id in the route: nothing can load, so it reads as not
  // found rather than a disabled query's endless pending state —
  // and the suspense content below is rendered only with a meal id
  // (#1229 constraint: no gated suspense queries).
  if (!mealId) {
    return <RouteErrorView isNotFound />;
  }

  return (
    <QueryErrorResetBoundary>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={retry => {
            // The boundary's fallback receives only the retry, so
            // the not-found distinction is read off the failed
            // query's cached error (the host owns the query key):
            // a 404 is an answer — the meal does not exist — while
            // any other failure is transient and offers the retry.
            const error = queryClient.getQueryState(queryKeys.meal(mealId))
              ?.error;
            if (isMealNotFoundError(error)) {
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
          {/* The Suspense fallback renders the view in its loading
              state — empty with the loading flag on — exactly as
              the old isPending gate presented it while the read
              was in flight (a paused offline fetch stays here too:
              it suspends rather than settling). */}
          <Suspense
            fallback={<MealDetailView meal={null} mealId={mealId} loading />}
          >
            <MealDetailContent mealId={mealId} />
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
