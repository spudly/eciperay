import type {
  DiscoveryCardActionData,
  DiscoveryActionItem,
  RecipesListViewProps,
} from '@eciperay/client';
import {
  buildRecipePermalink,
  demoRecipeListFilters,
  formatCondensedNutritionParts,
  formatDiscoveryListMeta,
  formatRecipeListSubtitle,
  formatSatietyLabel,
  groupRecipesByFirstLetter,
  groupRecipesByTag,
  hasRecipeWarnings,
  RECIPE_WARNING_INDICATOR,
  formatYieldLabel,
  getDisplayRating,
  invalidateRecipeQueries,
  makeRecipeDetail,
  recipeBrowseModeFromPageValue,
  recipeBrowseModeToPageValue,
  WEB_APP_BASE_URL,
  type RecipeBrowseMode,
} from '@eciperay/client';
import type {
  CookLogInput,
  PublicRecipeDiscoveryItem,
  RecipeDetail,
  SavedRecipeItem,
} from '@eciperay/types';
import {
  RecipesPage,
  type RecipeBrowseModeValue,
  type RecipesPageDiscoveryItem,
  type RecipesPageIngredientPicker,
  type RecipesPageItem,
} from '@spudly/ui';
import {useLingui} from '@lingui/react';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import {useEffect, useRef, useState} from 'react';

import {eciperay} from '../../lib/api';
import {recipeHref} from '../../lib/deepLinks';

/**
 * The app host's props: the shared view-props type minus `onRecipeDelete` and
 * `onRecipePress`. The shared type keeps both because the web mirror's own DOM
 * list still offers per-row delete and press handling; the app list offers
 * neither — @spudly/ui 1.8.0 removed `onRecipeDelete` from RecipesPage
 * (deleting a recipe is a recipe-detail action, where RecipeDetailPage already
 * exposes it), and 1.15.0 made the rows links (#248): each item carries its
 * deep-link `href` (see the item mapping below) and the page renders real
 * links, so there is no row press to forward.
 */
type RecipesListViewOwnProps = Omit<
  RecipesListViewProps,
  | 'onRecipeDelete'
  | 'onRecipePress'
  // The page's filter controls are gone (#806, DS #973): filtering
  // lives in the search query's syntax (#611), so the view carries
  // only the search pair from the shared filter controls.
  | 'ingredient'
  | 'onIngredientChange'
  | 'minCalories'
  | 'onMinCaloriesChange'
  | 'maxCalories'
  | 'onMaxCaloriesChange'
  | 'minSatiety'
  | 'onMinSatietyChange'
  | 'maxSatiety'
  | 'onMaxSatietyChange'
  | 'sort'
  | 'onSortChange'
  | 'sortDir'
  | 'onSortDirChange'
> & {
  /**
   * The own list's next-page failure, composed by the screen (which owns the
   * infinite query's error latch): the page renders it as the own section's
   * load-more error row, in place of the DS Alert the screen used to render
   * under the list (@spudly/ui 6.x is pages-only; the alert's surface is the
   * page's `ownLoadMoreErrorMessage` prop now).
   */
  loadMoreErrorMessage?: string | null;
  /** The load-more error row's retry intent. */
  onLoadMoreRetry?: () => void;
  /**
   * The own section's pagination continuation (design-system#559):
   * the DS page's own pagination instance drives this callback,
   * gated on the own section's state only — distinct from
   * `onLoadMore`, which is the discovery section's continuation.
   * Without it, a discovery-section error state silences the whole
   * list's end-reached signal and own/shared next pages never load.
   */
  onOwnLoadMore?: () => void;
  /**
   * The own list's first-load failure, composed by the screen (which owns the
   * infinite query): the page renders it as the own section's error state
   * (`ownErrorMessage`), distinct from the load-more failure above.
   */
  ownErrorMessage?: string | null;
  /**
   * The own-library browse mode (#794 tranche 3 host adoption): the
   * screen owns the mode state (and the A–Z title sort it applies);
   * the view translates it to the DS page's vocabulary, groups the
   * personal area with the client helpers, and passes the sections
   * through. Absent (demo / signed-out compositions), no switcher
   * renders and the own list stays flat.
   */
  browseMode?: RecipeBrowseMode;
  /** Reports a browse-mode selection from the page's switcher. */
  onBrowseModeChange?: (mode: RecipeBrowseMode) => void;
  /**
   * The By-ingredient picker slot's data (#794 tranche 3), composed
   * by the screen from the ingredient-names endpoint: the view
   * forwards it to the page untouched.
   */
  ingredientPicker?: RecipesPageIngredientPicker;
  /**
   * Recipes shared with the user, in the shared query's order: the view appends
   * them to the own section after the created rows (the unified browse, #412 —
   * the mapping that used to live in SharedWithMeView).
   */
  sharedRecipes?: RecipeDetail[];
  /**
   * The viewer's saved recipes (#794 tranche 2, Stephen's decision
   * 4b): the view merges them into the own section after the shared
   * rows, each carrying the "Saved" badge — there is no distinct
   * Saved section. The screen supplies them unfiltered (it empties
   * the list while a search/filter is active, mirroring the web
   * host).
   */
  savedRecipes?: SavedRecipeItem[];
  /**
   * Builds the discovery card actions for one item (#794 tranche 2):
   * the screen owns the shared discovery-actions hook and passes its
   * builder through, so the view stays a pure mapping. Absent (the
   * signed-out / demo compositions), discovery items get no actions.
   */
  discoveryActionsFor?: (
    item: DiscoveryActionItem,
  ) => DiscoveryCardActionData[];
  /**
   * Public discovery recipes: the view maps them into the page's discovery
   * section under the same filter state as the own section.
   */
  discoveryRecipes?: PublicRecipeDiscoveryItem[];
  /** The discovery section's first load in flight, composed by the screen. */
  loadingDiscovery?: boolean;
  /**
   * The discovery section's first-load failure, composed by the screen: the
   * page renders it as the discovery section's error state, distinct from the
   * own section's errors (neither section hides the other).
   */
  discoveryErrorMessage?: string | null;
  /**
   * The own section's next page in flight (created or shared query), composed
   * by the screen: the page renders its own-section loading row. Distinct from
   * `isFetchingNextPage`, which is the discovery section's fetch signal in the
   * page's contract.
   */
  isFetchingNextOwnPage?: boolean;
};

/**
 * The subtitle for a RecipesPage row: servings · time · condensed nutrition
 * (calories · protein · carbs · fat, each only when known) · satiety, with no
 * rating segment. It mirrors the shared `formatRecipeListSubtitle` minus the
 * rating text `formatRecipeListMeta` embeds — the page renders the rating
 * itself as the row's stars (the log-cook control), so keeping the text would
 * show the rating twice. The card's helper is unchanged in shape: the Home
 * list's card renders no stars, so its subtitle keeps the rating text. The
 * servings segment uses the shared `formatServingsLabel` so the pluralization
 * (#278) matches the cards.
 */
const formatRecipesPageSubtitle = (recipe: RecipeDetail) =>
  `${formatYieldLabel(recipe)}${(recipe.cookTimeMin ?? recipe.totalTimeMin) ? ` · ${recipe.cookTimeMin ?? recipe.totalTimeMin} min` : ''} · ${[
    ...formatCondensedNutritionParts(recipe),
    formatSatietyLabel(recipe.satietyScore, recipe.nutritionStatus),
  ].join(' · ')}`;

// The author byline is omitted entirely when the author has no
// display name (#498) — see the web Discover host's formatAuthorName.
const formatDiscoveryAuthorName = (
  authorDisplayName: string | null,
): string | null => {
  const trimmed = authorDisplayName?.trim();
  return trimmed ? trimmed : null;
};

// Feed items carry their author's user id (#794 tranche 2, for the
// Follow/Unfollow card action); public-search items do not. The
// discovery rows are typed as the public item, so the id is read
// structurally — a string authorId when the row carries one, else null.
const discoveryAuthorId = (recipe: PublicRecipeDiscoveryItem): string | null =>
  'authorId' in recipe && typeof recipe.authorId === 'string'
    ? recipe.authorId
    : null;

// One discovery-section row, composed exactly as the web host composes
// its rows (author byline, when there is one, plus the discovery meta
// line; the DS page only renders the string). The destination is the
// recipe's public permalink — on native the page's link opens it
// through Linking, the same treatment shared rows get.
const toDiscoveryItem = (
  recipe: PublicRecipeDiscoveryItem,
  authorByline: (authorName: string) => string,
  actions?: DiscoveryCardActionData[],
): RecipesPageDiscoveryItem => {
  const authorName = formatDiscoveryAuthorName(recipe.authorDisplayName);
  return {
    id: recipe.id,
    title: recipe.title,
    subtitle: `${authorName ? authorByline(authorName) : ''}${formatDiscoveryListMeta(recipe)}`,
    imageUrl: recipe.imageUrl,
    href: buildRecipePermalink(WEB_APP_BASE_URL, recipe),
    ...(actions && actions.length > 0 ? {actions} : {}),
  };
};

/**
 * The Recipes screen's view (#49, stage 2): the design system's RecipesPage
 * renders the screen — bounded list, rows — and this component is
 * its app-side host. Everything the page must not own stays here: the
 * view-model mapping (the subtitle is the app's list meta line — see
 * `formatRecipesPageSubtitle` above — and the item's `rating` is the app's
 * display rating) and the cook-log composition below. (@spudly/ui 16.2.0's
 * RecipesPage renders no search field or filter UI of its own — filtering
 * lives in the search query, DS #973 — so this host no longer forwards the
 * filter controls to the page; they still drive the screen's queries.)
 *
 * The layout regressions the old hand-rolled list guarded in this file — #188
 * (bounded flex: 1 list, filters as its header) and #162 (the DS SearchField
 * untouched) — are structural in the DS page now; the view tests here still pin
 * the rendered contract (bounded scroll view, header filters, element
 * presence).
 */

export const RecipesListView = ({
  isLoading,
  recipes,
  sharedRecipes = [],
  savedRecipes = [],
  discoveryActionsFor,
  discoveryRecipes = [],
  loadingDiscovery = false,
  discoveryErrorMessage,
  isFetchingNextOwnPage = false,
  isFetchingNextPage,
  onLoadMore,
  onOwnLoadMore,
  search,
  onSearchChange,
  loadMoreErrorMessage,
  onLoadMoreRetry,
  ownErrorMessage,
  browseMode,
  onBrowseModeChange,
  ingredientPicker,
}: RecipesListViewOwnProps) => {
  const {i18n} = useLingui();
  // The cook-log form's open state: DS 14's RecipesPage renders ONE
  // expanded form from the `cookLogForm` data prop (#687), so a single
  // open recipe id replaces the old per-row accessory set — opening a
  // second row's form closes the first. (The Home list adopted the
  // same pattern in #722 via the DS HomePage's own `cookLogForm`
  // prop, which retired the last local cook-log form.)
  const [openCookLogId, setOpenCookLogId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const recipesById = new Map(recipes.map(recipe => [recipe.id, recipe]));

  const openCookLog = (recipeId: string) => {
    // Shared rows carry `canLogCook: false`, so the page renders no
    // log-cook control for them; this guard is the host's half of the
    // same rule (cook logs are owner-only), mirroring the web host —
    // a press for an id that is not a created recipe is ignored.
    /* istanbul ignore next -- the page renders a log-cook control only for rows in this list, so it cannot call this with an unknown id */
    if (!recipesById.has(recipeId)) {
      return;
    }
    openFormSessionRef.current += 1;
    setOpenCookLogId(recipeId);
  };

  const closeCookLog = () => {
    setOpenCookLogId(null);
  };

  const openCookLogRecipe = openCookLogId
    ? recipesById.get(openCookLogId)
    : undefined;

  // A form-session token, mirroring the web host: a save completing
  // after its form was replaced must not close the replacement
  // (invalidation always runs).
  const openFormSessionRef = useRef(0);
  const createCookLogMutation = useMutation({
    mutationFn: ({
      input,
      recipe,
    }: {
      input: CookLogInput;
      recipe: RecipeDetail;
      session: number;
    }) => eciperay.cookLogs.create(recipe.id, recipe.versionId, input),
    onSuccess: async (_data, variables) => {
      await invalidateRecipeQueries(
        queryClient,
        variables.recipe.id,
        variables.recipe.versionId,
      );
      if (openFormSessionRef.current === variables.session) {
        closeCookLog();
      }
    },
  });

  // Reconcile the open form with the rows actually in the list: when
  // its recipe leaves the list (filtered out, or the loading-to-empty
  // transition), the form closes, so a recipe that later returns
  // comes back closed.
  useEffect(() => {
    if (
      openCookLogId !== null &&
      !recipes.some(recipe => recipe.id === openCookLogId)
    ) {
      setOpenCookLogId(null);
    }
  }, [recipes, openCookLogId]);

  // Personal-area entries (#794 tranche 3), mirroring the web host:
  // each recipe's data (title/tags — the grouping inputs) paired with
  // its mapped row item, built in one pass so the flat list and the
  // grouped sections below can never drift apart.
  type PersonalEntry = {
    title: string;
    tags?: readonly {name: string}[] | null;
    item: RecipesPageItem;
  };
  const ownEntries: PersonalEntry[] = recipes.map(recipe => ({
    title: recipe.title,
    tags: recipe.tags,
    item: {
      id: recipe.id,
      href: recipeHref(recipe),
      title: recipe.title,
      // Very small warning indicator (#643 warnings tranche), mirroring
      // the web list: ⚠ at the end of a warned owner's recipe subtitle.
      subtitle: hasRecipeWarnings(recipe)
        ? `${formatRecipesPageSubtitle(recipe)} · ${RECIPE_WARNING_INDICATOR}`
        : formatRecipesPageSubtitle(recipe),
      rating: getDisplayRating(recipe),
      imageUrl: recipe.imageUrl,
    },
  }));
  const items: RecipesPageItem[] = ownEntries.map(entry => entry.item);

  // Shared-with-me rows, in the shared query's order after the user's
  // own recipes (the unified browse, #412 — this mapping moved here
  // from the retired SharedWithMeView): same subtitle composition the
  // shared screen used (its rating stays in the text — these rows
  // have no log-cook rating control), with the "Shared" badge, the
  // public permalink the old row's link pointed at, and
  // `canLogCook: false` so the page renders no log-cook control for
  // them at all (DS #543; cook logs are owner-only).
  const sharedEntries: PersonalEntry[] = sharedRecipes.map(recipe => ({
    title: recipe.title,
    tags: recipe.tags,
    item: {
      id: recipe.id,
      href: buildRecipePermalink(WEB_APP_BASE_URL, recipe),
      title: recipe.title,
      subtitle: formatRecipeListSubtitle(recipe),
      imageUrl: recipe.imageUrl,
      // Family-shared rows (#617) carry the "Family" badge, mirroring
      // the web host; the server marks them `sharedVia: 'family'`.
      badgeLabel: recipe.sharedVia === 'family' ? 'Family' : 'Shared',
      canLogCook: false,
    },
  }));
  const sharedItems: RecipesPageItem[] = sharedEntries.map(
    entry => entry.item,
  );

  // Saved recipes merged into the own section with the "Saved" badge
  // (#794 tranche 2, Stephen's decision 4b — NOT a distinct section),
  // mirroring the web host: after own + shared, skipping any recipe
  // already present in either, with the public permalink destination
  // and no log-cook control (cook logs are owner-only).
  const ownAndSharedIds = new Set([
    ...recipes.map(recipe => recipe.id),
    ...sharedRecipes.map(recipe => recipe.id),
  ]);
  const savedEntries: PersonalEntry[] = savedRecipes
    .filter(saved => !ownAndSharedIds.has(saved.recipeId))
    .map(saved => {
      const authorName = formatDiscoveryAuthorName(saved.authorDisplayName);
      return {
        title: saved.title,
        // Saved rows carry no tag data (the tranche-1 saved-list
        // shape), so in Categories mode they land in Untagged.
        tags: null,
        item: {
          id: saved.recipeId,
          href: buildRecipePermalink(WEB_APP_BASE_URL, {
            id: saved.recipeId,
            slug: saved.slug,
          }),
          title: saved.title,
          subtitle: `${authorName ? `By ${authorName} · ` : ''}${formatDiscoveryListMeta(saved)}`,
          imageUrl: saved.imageUrl,
          badgeLabel: 'Saved',
          canLogCook: false,
        },
      };
    });
  const savedItems: RecipesPageItem[] = savedEntries.map(entry => entry.item);

  // Grouped own sections for the Categories / A–Z browse modes
  // (#794 tranche 3): the client grouping helpers over the personal
  // entries; All and By-ingredient keep the flat list (ingredient
  // mode filters through the existing `ingredient` filter instead).
  const personalEntries: PersonalEntry[] = [
    ...ownEntries,
    ...sharedEntries,
    ...savedEntries,
  ];
  const ownSections =
    browseMode === 'categories'
      ? groupRecipesByTag(personalEntries, 'Untagged').map(section => ({
          title: section.title,
          items: section.items.map(entry => entry.item),
        }))
      : browseMode === 'a-z'
        ? groupRecipesByFirstLetter(personalEntries).map(section => ({
            title: section.title,
            items: section.items.map(entry => entry.item),
          }))
        : undefined;

  // The unified page (#412): the own section is the user's created
  // recipes followed by the recipes shared with them, and the
  // discovery section below it carries the public catalog — both
  // under the page's one search / filter state, with each section's
  // pagination and errors carried on its own props (design-system
  // #559: `onLoadMore` continues the discovery section and
  // `onOwnLoadMore` continues the own section, each gated on its
  // own section's state; the screen coordinates which queries each
  // continuation drives).
  return (
    <RecipesPage
      ownTitle={i18n._({id: 'recipes.ownTitle', message: 'Your recipes'})}
      ownRecipes={[...items, ...sharedItems, ...savedItems]}
      ownSections={ownSections}
      {...(browseMode !== undefined
        ? {
            browseMode: recipeBrowseModeToPageValue(browseMode),
            onBrowseModeChange: (pageValue: RecipeBrowseModeValue) => {
              onBrowseModeChange?.(recipeBrowseModeFromPageValue(pageValue));
            },
            browseModeLabels: {
              all: i18n._({id: 'recipes.browseModeAll', message: 'All'}),
              categories: i18n._({
                id: 'recipes.browseModeCategories',
                message: 'Categories',
              }),
              az: i18n._({id: 'recipes.browseModeAz', message: 'A–Z'}),
              ingredient: i18n._({
                id: 'recipes.browseModeIngredient',
                message: 'By ingredient',
              }),
            },
            browseModeLabel: i18n._({
              id: 'recipes.browseModeLabel',
              message: 'Browse mode',
            }),
            ingredientPicker,
          }
        : {})}
      loadingOwn={isLoading}
      ownErrorMessage={ownErrorMessage ?? null}
      isFetchingNextOwnPage={isFetchingNextOwnPage}
      isFetchingNextPage={isFetchingNextPage}
      ownLoadMoreErrorMessage={loadMoreErrorMessage ?? null}
      onOwnLoadMoreRetry={onLoadMoreRetry}
      ownLoadMoreRetryLabel="Try again"
      discoveryTitle="Discover"
      discoveryRecipes={discoveryRecipes.map(recipe =>
        toDiscoveryItem(
          recipe,
          authorName =>
            i18n._({
              id: 'recipes.authorByline',
              message: 'By {authorName} · ',
              values: {authorName},
            }),
          // Signed-in discovery items carry the four card actions
          // (#794 tranche 2) when the screen supplies the builder;
          // feed items also carry their author's id, which enables
          // the Follow/Unfollow action.
          discoveryActionsFor?.({
            id: recipe.id,
            authorId: discoveryAuthorId(recipe),
          }),
        ),
      )}
      loadingDiscovery={loadingDiscovery}
      discoveryErrorMessage={discoveryErrorMessage ?? null}
      onLogCookPress={openCookLog}
      cookLogForm={
        openCookLogRecipe
          ? {
              recipeId: openCookLogRecipe.id,
              isPending: createCookLogMutation.isPending,
              onSkip: () => {
                if (!createCookLogMutation.isPending) {
                  closeCookLog();
                }
              },
              onSubmit: values => {
                createCookLogMutation.mutate({
                  input: {authorStarRating: values.rating, notes: values.notes},
                  recipe: openCookLogRecipe,
                  session: openFormSessionRef.current,
                });
              },
            }
          : null
      }
      onLoadMore={onLoadMore}
      onOwnLoadMore={onOwnLoadMore}
      search={search}
      onSearchChange={onSearchChange}
    />
  );
};
