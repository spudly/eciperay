/* eslint-disable max-lines -- guest recipe host: every section's queries, mutations, and view-model mapping */
import {
  formatServingsOverviewLabel,
  GENERATED_RECIPE_IMAGE_ASPECT_RATIO,
  isActiveScaleMultiplier,
  queryKeys,
  RecipeDetailPage,
  RECIPE_SCALE_MULTIPLIERS,
  recipeAttribution,
  resizedImageUrl,
  servingsForMultiplier,
  toRecipeDetailIngredients,
  toRecipeDetailInstructions,
  toRecipeDetailPageCommentsProps,
  useAuth,
  useRecipeCommentsProps,
  type RecipeScaleMultiplier,
} from '@eciperay/client';
import type {
  RecipeCommunityRating,
  RecipeDetail,
  RecipeStarRating,
} from '@eciperay/types';
import {useLingui} from '@lingui/react';
import {tagColorNameForHex} from '@spudly/ui/themes/tagColors';
import {
  QueryErrorResetBoundary,
  useSuspenseQuery,
} from '@tanstack/react-query';
import {Suspense, useState, type ReactNode} from 'react';

import {PrintRecipeSheet} from '../components/PrintRecipeSheet.js';
import {QueryErrorBoundary} from '../components/QueryErrorBoundary.js';
import {eciperay} from '../lib/api.js';

/**
 * The unified recipe page's guest host (#649 tranche 2): the design
 * system's RecipeDetailPage in its guest form — a single scroll holding
 * the overview, ingredients, instructions, and engagement sections —
 * for every viewer who is not the recipe's owner: a signed-in non-owner
 * (public recipe or one shared with them) gets the signed-in treatment
 * (ratings, comments where access allows), and a signed-out visitor
 * gets the same rendering with no actions. Since @spudly/ui 16.2
 * (DS #974) the guest form carries no CTA bar at all — the sign-up /
 * save-a-copy / get-the-app card and its clone mutation left the
 * contract with it. This component keeps everything the DS page must not
 * own: the rating mutation, and the per-section view-model
 * mapping (servings/scale selection, the missing-ingredient set and the
 * substitutions lookup it drives, the ratings view-model). It was the
 * ready-state half of the retired PublicRecipePage host; the unified
 * RecipeDetailPage now owns the fetching, the slug-canonical redirect,
 * the document head, and the loading / notFound / unavailable states
 * for both recipe routes.
 */

export type GuestRecipe = Pick<
  RecipeDetail,
  | 'id'
  | 'title'
  | 'description'
  | 'servings'
  | 'prepTimeMin'
  | 'cookTimeMin'
  | 'totalTimeMin'
  | 'imageUrl'
  | 'tags'
  | 'provenance'
  | 'ingredients'
  | 'instructions'
  | 'tips'
>;

type RecipeGuestHostProps = {
  recipe: GuestRecipe;
  /** #879: the auto-generated image may still be in flight — the page
   * renders its skeleton hero at the generated image's aspect ratio. */
  isImagePending?: boolean;
  communityRating?: RecipeCommunityRating | null;
  viewerRating?: RecipeStarRating | null;
  viewerRatingIsStale?: boolean;
  shareToken?: string;
  /** The route's slug segment, for the public query's cache key. */
  slug?: string;
  /**
   * Comments cross through the public comments endpoint (the public
   * route's mode, carrying the share token) when set; on the app route
   * a signed-in non-owner's comments use the authenticated endpoint.
   */
  publicList?: boolean;
};

/**
 * The scale string the page shows as selected for a base/current servings
 * pair when the servings were not set through a scale selection (copied
 * from the app detail host): the preset's string when the applied
 * servings are exactly that preset's, otherwise the exact servings ratio
 * as a plain number string.
 */
const deriveScaleValue = (
  baseServings: number,
  currentServings: number,
): string => {
  const preset = RECIPE_SCALE_MULTIPLIERS.find(multiplier =>
    isActiveScaleMultiplier(baseServings, currentServings, multiplier),
  );
  return preset === undefined
    ? String(currentServings / baseServings)
    : String(preset);
};

type Substitutions = Awaited<
  ReturnType<typeof eciperay.ai.substitutions>
>;

/**
 * The substitutions read (#1229 tranche 13): the missing-ingredient
 * lookup, converted to `useSuspenseQuery`. The old query was gated
 * twice — `enabled: missingNames.length > 0 && Boolean(session)` —
 * and a gated query cannot be a suspense query, so the gate is
 * restructured, not swapped: the host renders this content
 * component only when at least one ingredient is marked missing AND
 * a session exists (a conditionally rendered child, following the
 * VersionRecipeContent pattern in CookingModeHost), so the hook
 * itself is ungated. It renders through a render prop so the host
 * above the boundary keeps every other section — and all of the
 * page's interactive state — mounted while this read is in flight:
 * the host's Suspense fallback is the same page with the section's
 * loading flag set, exactly as the old `isFetching` flag behaved.
 */
const SubstitutionsContent = ({
  recipeId,
  missingNames,
  children,
}: {
  recipeId: string;
  missingNames: string[];
  children: (
    substitutions: Substitutions,
    isFetching: boolean,
  ) => ReactNode;
}) => {
  const {data: substitutions, isFetching} = useSuspenseQuery({
    queryKey: [...queryKeys.recipe(recipeId), 'substitutions', missingNames],
    queryFn: () => eciperay.ai.substitutions(recipeId, missingNames),
  });

  return <>{children(substitutions, isFetching)}</>;
};

export const RecipeGuestHost = ({
  recipe,
  isImagePending = false,
  communityRating,
  viewerRating,
  shareToken,
  publicList = false,
}: RecipeGuestHostProps) => {
  const {i18n} = useLingui();
  const {session} = useAuth();
  const id = recipe.id;

  // Comments: the section's query, drafts, and mutations live in
  // useRecipeCommentsProps; on the public route it runs in its
  // public-list mode, on the app route in its authenticated mode.
  // No ownerUserId either way: delete eligibility stays author-only,
  // as the retired public page behaved. The props pass through the
  // page stripper (#869, DS #1067): the guest page's comments
  // contract carries no composer — there is no standalone comment
  // form — and its section renders only when comments exist.
  const commentsProps = toRecipeDetailPageCommentsProps(
    useRecipeCommentsProps(eciperay, {
      recipeId: id,
      shareToken,
      publicList,
      surfaceMutationErrors: true,
    }),
  );

  // @spudly/ui 16.2.0 removed the guest CTA card and its clone /
  // sign-up / get-the-app intents altogether (DS #974), so this host
  // no longer wires a clone mutation for the guest page.

  // Servings and scale selection: the selection records the page's raw
  // scale value alongside the servings it applies; when the servings
  // moved without a selection behind them, the value re-derives from
  // the servings that actually apply.
  const [servings, setServings] = useState<number | null>(null);
  const [scaleSelection, setScaleSelection] = useState<{
    baseServings: number;
    servings: number;
    value: string;
  } | null>(null);

  // Ingredients: the missing set and the substitutions lookup it drives
  // stay host-side; rows are view-modeled with their missing flags.
  const [missingIds, setMissingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const toggleMissing = (ingredientId: string) => {
    setMissingIds(current => {
      const next = new Set(current);
      if (next.has(ingredientId)) {
        next.delete(ingredientId);
      } else {
        next.add(ingredientId);
      }
      return next;
    });
  };
  const missingNames = recipe.ingredients
    .filter(ingredient => missingIds.has(ingredient.id))
    .map(ingredient => ingredient.name);
  // The substitutions endpoint requires an account: a signed-out
  // visitor can still mark ingredients missing, but the lookup
  // stays off rather than firing a request that can only 401 — the
  // host renders SubstitutionsContent only when this holds (see its
  // doc comment), so the suspense hook inside it stays ungated.
  const shouldFetchSubstitutions =
    missingNames.length > 0 && Boolean(session);

  const baseServings = recipe.servings;
  const currentServings = servings ?? baseServings;
  const scaleFactor = currentServings / baseServings;
  const scaleValue =
    scaleSelection &&
    scaleSelection.baseServings === baseServings &&
    scaleSelection.servings === currentServings
      ? scaleSelection.value
      : deriveScaleValue(baseServings, currentServings);

  // Ratings (@spudly/ui 17, DS #1067 — the v17 adoption needed by
  // #891): the hero ratings overlay is two numbers plus press
  // intents. The guest page has no log-a-cook flow, so the row is
  // display-only here — the viewer's own rating when they have
  // one, the community average otherwise; the old controlled star
  // input and its put/delete rating mutation left the contract.
  const ratings = {
    communityRating: communityRating?.average ?? null,
    personalRating: session ? (viewerRating ?? null) : null,
  };

  // The guest page, parameterized by the substitutions read so the
  // read's boundaries below can render this same page in its
  // loading and empty states. Every hook and piece of interactive
  // state (servings/scale, the missing set, the comments props from
  // the shared hook) lives in this host, above those boundaries, so
  // a suspending or failed substitutions lookup never unmounts
  // them. The comments read itself does not convert in this
  // tranche: it lives in useRecipeCommentsProps, a hook shared with
  // native in @eciperay/client whose props also carry the draft
  // state and mutations — the #1229 constraint keeps shared hooks
  // gated unless a conversion is verified on native.
  const renderPage = (
    substitutions: Substitutions,
    isLoadingSubstitutions: boolean,
  ) => (
    <>
      {/* Browser print (#1065): the print-only sheet, mirroring the
          owner host — Ctrl+P prints the clean recipe format instead
          of the full page. */}
      <PrintRecipeSheet recipe={recipe} />
      <RecipeDetailPage
      state="ready"
      viewer={session ? 'signedIn' : 'signedOut'}
      overview={{
        imageUrl: resizedImageUrl(recipe.imageUrl, 1200),
        // #879: pending skeleton at the host's generation aspect
        // ratio, mirroring the owner host (see RecipeDetailHost).
        isImagePending,
        imageAspectRatio: GENERATED_RECIPE_IMAGE_ASPECT_RATIO,
        title: recipe.title,
        description: recipe.description,
        // Attribution (#609): @spudly/ui 15.1's guest overview carries
        // the attribution data prop (DS #945) — the client's mapping
        // of the recipe's provenance record (linked source name for a
        // URL import, identification text for a cookbook/other
        // import); undefined for every other provenance, so
        // non-imported recipes render no attribution line. This is
        // the public surface the #609 plan requires attribution on.
        attribution: recipeAttribution(recipe.provenance),
        servingsLabel: formatServingsOverviewLabel(recipe, currentServings),
        ...(recipe.prepTimeMin ? {prepTimeLabel: `${recipe.prepTimeMin}m`} : {}),
        ...(recipe.cookTimeMin ? {cookTimeLabel: `${recipe.cookTimeMin}m`} : {}),
        // Tips (#635 final tranche): @spudly/ui 15's guest overview
        // carries plural cookingTipLabels (DS #939, mirroring the owner
        // overview's DS #918 prop) — one label per tip, each keeping
        // its "Tip: " lead-in, in array order; omitted entirely when
        // the version has none, so tipless recipes render no lines.
        cookingTipLabels:
          recipe.tips && recipe.tips.length > 0
            ? recipe.tips.map(tip =>
                i18n._({
                  id: 'recipeDetail.tipLabel',
                  message: 'Tip: {tip}',
                  values: {tip},
                }),
              )
            : undefined,
        tags: recipe.tags.map(tag => ({
          id: tag.id,
          name: tag.name,
          color: tagColorNameForHex(tag.color),
        })),
      }}
      ingredients={{
        servings: currentServings,
        onServingsChange: (nextServings: number) => {
          setScaleSelection({
            baseServings,
            servings: nextServings,
            value: deriveScaleValue(baseServings, nextServings),
          });
          setServings(nextServings);
        },
        scaleValue,
        onScaleChange: (value: string) => {
          const nextServings = servingsForMultiplier(
            baseServings,
            Number(value) as RecipeScaleMultiplier,
          );
          setScaleSelection({baseServings, servings: nextServings, value});
          setServings(nextServings);
        },
        // Section/group headings ride through the shared mapper
        // (#896 tranche 3): heading rows cross with their kind and
        // their text as the label, never scaled or markable.
        ingredients: toRecipeDetailIngredients(
          recipe.ingredients,
          recipe.instructions,
          scaleFactor,
          missingIds,
        ),
        onIngredientPress: toggleMissing,
        loadingSubstitutions: isLoadingSubstitutions,
        substitutions: substitutions.map(substitution => ({
          ingredient: substitution.ingredient,
          suggestions: substitution.suggestions.join(', '),
        })),
      }}
      instructions={{
        // Heading rows and step titles ride through the shared
        // mapper (#896 tranche 3) so the DS page can group steps
        // under their section headings with continuous numbering.
        instructions: toRecipeDetailInstructions(recipe.instructions),
      }}
      ratings={ratings}
      comments={commentsProps}
      />
    </>
  );

  // No lookup to run (nothing marked missing, or signed out): the
  // page renders directly with an empty, settled substitutions
  // section, as the old gated query's disabled state did.
  if (!shouldFetchSubstitutions) {
    return renderPage([], false);
  }

  // The lookup runs as the conditionally rendered SubstitutionsContent
  // child, under its own Suspense + error boundary pair for the
  // substitutions section — never a page-level boundary in effect:
  // both fallbacks render this same page, the Suspense fallback with
  // the section's loading flag set (the old isFetching state) and
  // the error fallback with an empty section (the old failed query
  // left data empty and rendered no error UI; a later change to the
  // missing set remounts the boundary under a new key and retries
  // with the new lookup). The boundary is keyed by the missing set
  // for exactly that remount.
  return (
    <QueryErrorResetBoundary key={missingNames.join('\u0000')}>
      {({reset}) => (
        <QueryErrorBoundary
          onReset={reset}
          fallback={() => renderPage([], false)}
        >
          <Suspense fallback={renderPage([], true)}>
            <SubstitutionsContent recipeId={id} missingNames={missingNames}>
              {(substitutions, isFetching) =>
                renderPage(substitutions, isFetching)
              }
            </SubstitutionsContent>
          </Suspense>
        </QueryErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
};
