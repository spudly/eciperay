import {useAuth, WEB_APP_BASE_URL} from '@eciperay/client';
import type {
  RecipeDetail,
  RecipeRatingSummary,
  RecipeVersionSummary,
} from '@eciperay/types';
import {
  act,
  fireEvent,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import React, {useState} from 'react';
import {Alert, Linking, Pressable, Share, Text} from 'react-native';
import Print from 'react-native-print';

import {
  makeCookLog,
  makeRecipeDetail,
  makeRecipeVersionSummary,
  VERSION_ID,
} from '../../__tests__/fixtures/recipe';
import {makeQueryClient, renderWithProviders} from '../../__tests__/testUtils';
import {eciperay} from '../../lib/api';
import {
  recipeCookHref,
  recipeEditHref,
  recipeTweakAiHref,
} from '../../lib/deepLinks';

import {RecipeDetailView} from './RecipeDetailView';

jest.mock('../../lib/api');
jest.mock('@eciperay/client', () => ({
  ...jest.requireActual('@eciperay/client'),
  useAuth: jest.fn(),
}));

const mockUseAuth = useAuth as jest.Mock;
const mockPutRating = eciperay.recipes.putRating as jest.Mock;
const mockCreateVersion = eciperay.versions.create as jest.Mock;
const mockActivateVersion = eciperay.versions.activate as jest.Mock;
const mockSubstitutions = eciperay.ai.substitutions as jest.Mock;
const mockNutrition = eciperay.ai.nutrition as jest.Mock;
const mockListCookLogs = eciperay.cookLogs.list as jest.Mock;
const mockCreateCookLog = eciperay.cookLogs.create as jest.Mock;
const mockListComments = eciperay.recipes.listComments as jest.Mock;
const mockDeleteRating = eciperay.recipes.deleteRating as jest.Mock;
// The api mock's recipes surface predates getShareLink; attach the mock
// here (test-file only) so the share-press token flow can be driven.
const mockMe = eciperay.auth.me as jest.Mock;
const mockGetShareLink = jest.fn();
(
  eciperay.recipes as unknown as Record<string, jest.Mock>
).getShareLink = mockGetShareLink;

// The view's remaining screen callbacks: navigation left the prop
// surface with @spudly/ui 1.15.0 (#248) — the overview's navigation
// actions are hrefs the view composes itself — so only the true
// actions (delete, create-a-draft's editor landing) and the
// view-state callbacks remain.
type Callbacks = {
  onDelete: jest.Mock;
  onViewVersion: jest.Mock;
  onEditVersion: jest.Mock;
};

const makeCallbacks = (): Callbacks => ({
  onDelete: jest.fn(),
  onViewVersion: jest.fn(),
  onEditVersion: jest.fn(),
});

/**
 * The screen's stateful shell, minus its queries: servings and version
 * selection live here exactly as the screen holds them, so version switches and
 * scaling flow through the view the way they do in the app.
 */
const Harness = ({
  recipe,
  versions,
  callbacks,
  initialServings,
  isImagePending,
}: {
  recipe: RecipeDetail;
  versions: RecipeVersionSummary[];
  callbacks: Callbacks;
  initialServings?: number;
  isImagePending?: boolean;
}) => {
  const [servings, setServings] = useState<number | null>(
    initialServings ?? null,
  );
  const [selectedVersionId, setSelectedVersionId] = useState(recipe.versionId);
  const displayRecipe =
    selectedVersionId === recipe.versionId
      ? recipe
      : {...recipe, versionId: selectedVersionId};
  const currentServings = servings ?? displayRecipe.servings;

  return (
    <>
      <Pressable
        testID="external-servings-6"
        onPress={() => {
          // A servings change that bypasses the view's own servings /
          // scale callbacks (the screen resetting servings on a version
          // switch): the host must re-derive the scale selection from
          // the servings that actually apply.
          setServings(6);
        }}
      >
        <Text>external-servings-6</Text>
      </Pressable>
      {versions
        .filter(version => version.id !== selectedVersionId)
        .map(version => (
          <Pressable
            key={version.id}
            testID={`switch-display-${version.id}`}
            onPress={() => {
              setSelectedVersionId(version.id);
            }}
          >
            <Text>{`switch-display-${version.id}`}</Text>
          </Pressable>
        ))}
      <RecipeDetailView
        recipe={recipe}
        displayRecipe={displayRecipe}
        isImagePending={isImagePending}
        versions={versions}
        currentServings={currentServings}
        scaleFactor={currentServings / displayRecipe.servings}
        onServingsChange={setServings}
        onDelete={callbacks.onDelete}
        onViewVersion={callbacks.onViewVersion}
        onEditVersion={callbacks.onEditVersion}
      />
    </>
  );
};

const renderView = async (
  overrides: Partial<RecipeDetail & RecipeRatingSummary> = {},
  versions: RecipeVersionSummary[] = [makeRecipeVersionSummary()],
  initialServings?: number,
  locale?: 'en-XA',
  isImagePending?: boolean,
) => {
  const callbacks = makeCallbacks();
  const recipe = makeRecipeDetail(
    overrides as Partial<RecipeDetail>,
  ) as RecipeDetail & RecipeRatingSummary;
  Object.assign(recipe, overrides);
  const utils = await renderWithProviders(
    <Harness
      recipe={recipe}
      versions={versions}
      callbacks={callbacks}
      initialServings={initialServings}
      isImagePending={isImagePending}
    />,
    makeQueryClient(),
    locale ? {locale} : undefined,
  );
  return {callbacks, recipe, ...utils};
};

const nutritionFixture = {
  satietyScore: 7,
  calories: 250,
  proteinG: 10,
  carbsG: 30,
  fatG: 8,
  fiberG: 4,
  sugarG: 5,
  sodiumMg: 500,
  preparedWeightG: 900,
  disclaimer: 'Estimate only',
};

/**
 * The scale presets are toggle Buttons since the chips retired: the selection
 * reads from the pressable ancestor's accessibility state (the label queries
 * the retired ToggleChip answered to are gone).
 */
const scaleSelected = (
  utils: {getByText: (text: string) => {parent: unknown}},
  label: string,
): boolean | undefined => {
  // The toggle Button's frame (role "button") is the first ancestor
  // carrying the selected state; Tamagui's press handling does not
  // surface as an onPress prop in the host tree.
  let node = utils.getByText(label) as {
    parent: typeof node;
    props: {
      accessibilityRole?: string;
      accessibilityState?: {selected?: boolean};
    };
  } | null;
  while (node && node.props.accessibilityRole !== 'button') {
    node = node.parent;
  }
  return node?.props.accessibilityState?.selected;
};

/**
 * @spudly/ui 17 (#1067): the servings / scale controls live in the
 * DS servings sheet — press the "N servings" badge to open it
 * before driving the stepper or the scale buttons inside.
 */
const openServingsSheet = async (
  utils: {findByText: (text: string) => Promise<unknown>},
  servings: number,
) => {
  await fireEvent.press(
    (await utils.findByText(`${servings} servings`)) as never,
  );
};

describe('RecipeDetailView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    jest.spyOn(Alert, 'alert').mockReturnValue(undefined);
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-uuid-1', email: 'test@example.com'}},
    });
    mockListComments.mockResolvedValue([]);
    mockListCookLogs.mockResolvedValue([]);
    mockNutrition.mockResolvedValue(nutritionFixture);
    mockSubstitutions.mockResolvedValue([]);
    mockCreateVersion.mockResolvedValue(
      makeRecipeVersionSummary({id: 'version-draft-1'}),
    );
    mockActivateVersion.mockResolvedValue(undefined);
    mockPutRating.mockResolvedValue({});
    mockCreateCookLog.mockResolvedValue({});
    mockDeleteRating.mockResolvedValue({});
    mockGetShareLink.mockResolvedValue({shareToken: 'share-token-123'});
    jest
      .spyOn(Share, 'share')
      .mockResolvedValue({action: 'sharedAction', activityType: undefined});
  });

  test('shows the version tips under Start Cooking (#635)', async () => {
    const {findByText} = await renderView({
      tips: ['Let it rest for juicier meat', 'Season generously'],
    });
    expect(
      await findByText('Tip: Let it rest for juicier meat'),
    ).toBeTruthy();
    expect(await findByText('Tip: Season generously')).toBeTruthy();
  });

  test('renders the overview with the image pending (#879)', async () => {
    // The pending flag crosses to the DS page's overview (its skeleton
    // hero); the rest of the overview renders as usual.
    const {findByText} = await renderView(
      {imageUrl: null},
      [makeRecipeVersionSummary()],
      undefined,
      undefined,
      true,
    );
    expect(await findByText('Test Recipe')).toBeTruthy();
    expect(await findByText('Start Cooking')).toBeTruthy();
  });

  test('renders the overview mapping: stats, chips, lifecycle, engagement', async () => {
    const {findByText, queryByText, getAllByText} = await renderView();
    expect(await findByText('Test Recipe')).toBeTruthy();
    // The single-scroll page shows the label twice: the overview stat and
    // the ingredients section's servings control.
    expect(getAllByText('Servings').length).toBeGreaterThan(0);
    // DS 14: the header pill carries the total time (prep 15 + cook
    // 30) and servings; the separate prep/cook stats are gone.
    expect(await findByText('45 min • Serves 4')).toBeTruthy();
    expect(await findByText('Start Cooking')).toBeTruthy();
    expect(await findByText('Edit')).toBeTruthy();
    expect(await findByText('Delete')).toBeTruthy();
    expect(await findByText('Tweak manually')).toBeTruthy();
    expect(await findByText('Tweak')).toBeTruthy();
    expect(await findByText('Sharing')).toBeTruthy();
    // @spudly/ui 17 (#1067): an unrated recipe's hero overlay
    // collapses to a single gray star — there is no "No community
    // ratings yet" line — and the comments section renders only
    // when the recipe actually has comments.
    expect(queryByText('No community ratings yet')).toBeNull();
    expect(queryByText('Comments')).toBeNull();
    // The default fixture's version is not an editable draft.
    expect(queryByText('Edit draft')).toBeNull();
  });

  test('renders existing comments without a standalone comment form (#869)', async () => {
    mockListComments.mockResolvedValue([
      {
        id: 'comment-1',
        recipeId: 'recipe-uuid-1',
        authorUserId: 'someone-else',
        authorDisplayName: 'Alex',
        body: 'Loved it!',
        contentRevision: 1,
        isStale: false,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]);
    const {findByText, queryByText} = await renderView();
    expect(await findByText('Comments')).toBeTruthy();
    expect(await findByText('Loved it!')).toBeTruthy();
    // DS #1067: the detail page carries no standalone comment form —
    // writing a comment happens inside the log-a-cook flow, where
    // rating and comment submit together.
    expect(queryByText('Add a comment')).toBeNull();
  });

  test('routes the overview actions: hrefs open deep links, actions stay callbacks', async () => {
    const {callbacks, recipe, findByText, getByLabelText} = await renderView();
    await fireEvent.press(await findByText('Start Cooking'));
    expect(Linking.openURL).toHaveBeenCalledWith(
      recipeCookHref(recipe.id, recipe.versionId, recipe.servings),
    );
    await fireEvent.press(await findByText('Edit'));
    expect(Linking.openURL).toHaveBeenCalledWith(recipeEditHref(recipe.id));
    await fireEvent.press(await findByText('Delete'));
    expect(callbacks.onDelete).toHaveBeenCalledTimes(1);
    await fireEvent.press(await findByText('Tweak'));
    expect(Linking.openURL).toHaveBeenCalledWith(recipeTweakAiHref(recipe.id));
    expect(getByLabelText('Print recipe')).toBeTruthy();
    expect(getByLabelText('Share recipe')).toBeTruthy();
  });

  test('renders the version history rows: summary label, date fallback, current marker (#936)', async () => {
    const active = makeRecipeVersionSummary({
      versionNumber: 2,
      changeSummary: 'Less salt',
    });
    const archived = makeRecipeVersionSummary({
      id: 'version-uuid-2',
      versionNumber: 1,
      derivedRole: 'archived',
    });
    const {findByText, getByLabelText, queryByLabelText} = await renderView(
      {},
      [active, archived],
    );
    // The row label is the DS's composition: the change summary when
    // the version carries one, its date label otherwise.
    expect(await findByText('v2 — Less salt')).toBeTruthy();
    expect(await findByText('v1 — Jan 1, 2024')).toBeTruthy();
    expect(await findByText('Current')).toBeTruthy();
    // Only the non-current row carries a Restore action.
    expect(getByLabelText('Restore version 1')).toBeTruthy();
    expect(queryByLabelText('Restore version 2')).toBeNull();
  });

  test('tweak manually creates a version and hands it to onViewVersion', async () => {
    const {callbacks, recipe, findByText} = await renderView();
    await fireEvent.press(await findByText('Tweak manually'));
    await waitFor(() => {
      expect(mockCreateVersion).toHaveBeenCalledWith(recipe.id);
    });
    await waitFor(() => {
      expect(callbacks.onViewVersion).toHaveBeenCalledWith('version-draft-1');
    });
  });


  test('restores a non-current version only after confirmation and shows the action message (#936)', async () => {
    const candidate = makeRecipeVersionSummary({
      id: 'version-candidate-1',
      versionNumber: 2,
      derivedRole: 'candidate',
      changeSummary: 'Better crust',
    });
    const {recipe, findByText, getByLabelText, getAllByText} =
      await renderView({}, [makeRecipeVersionSummary(), candidate]);
    expect(await findByText('v2 — Better crust')).toBeTruthy();
    await fireEvent.press(getByLabelText('Restore version 2'));
    // The confirmation opens first: nothing is restored yet.
    expect(await findByText('Restore this version?')).toBeTruthy();
    expect(mockActivateVersion).not.toHaveBeenCalled();
    const restoreButtons = getAllByText('Restore');
    await fireEvent.press(restoreButtons[restoreButtons.length - 1]);
    await waitFor(() => {
      expect(mockActivateVersion).toHaveBeenCalledWith(
        recipe.id,
        'version-candidate-1',
      );
    });
    expect(await findByText('Version restored')).toBeTruthy();
  });






  test('viewing an archived version has no Edit draft chip', async () => {
    const archived = makeRecipeVersionSummary({
      id: 'version-uuid-2',
      versionNumber: 2,
      derivedRole: 'archived',
    });
    const {findByText, queryByText, getByTestId} = await renderView({}, [
      makeRecipeVersionSummary(),
      archived,
    ]);
    await findByText('Test Recipe');
    // Switch the display to the archived version: the create-draft chip
    // clones the active version, so it must not be offered from here.
    await fireEvent.press(getByTestId('switch-display-version-uuid-2'));
    expect(queryByText('Edit draft')).toBeNull();
  });


  test('shows the community rating on the hero overlay and opens log-a-cook on press', async () => {
    const {findByText, getByLabelText} = await renderView({
      imageUrl: 'https://example.com/recipe.jpg',
      communityRating: {average: 4.6, count: 9, hasStaleRatings: false},
    });
    // @spudly/ui 17 (#1067): the ratings overlay is one press target
    // carrying the rating's accessible name — the stars are a
    // display, not an input — and its press opens the log-a-cook
    // flow, where the rating is entered. No rating mutation fires
    // from the detail page itself anymore.
    await fireEvent.press(getByLabelText('Community rating'));
    expect(await findByText('How did it go?')).toBeTruthy();
    expect(mockPutRating).not.toHaveBeenCalled();
    expect(mockDeleteRating).not.toHaveBeenCalled();
  });

  test('renders no rating press target when signed out', async () => {
    mockUseAuth.mockReturnValue({session: null});
    const {findByText, queryByLabelText} = await renderView({
      imageUrl: 'https://example.com/recipe.jpg',
      communityRating: {average: 4.6, count: 9, hasStaleRatings: false},
    });
    expect(await findByText('Test Recipe')).toBeTruthy();
    // Signed out, the host supplies no press intent: the hero
    // overlay is a plain display row with no accessible press
    // target (#1067).
    expect(queryByLabelText('Community rating')).toBeNull();
    expect(queryByLabelText('Your rating')).toBeNull();
  });

  test('scales ingredients and runs the substitutions flow', async () => {
    mockSubstitutions.mockResolvedValue([
      {ingredient: 'Flour', suggestions: ['Rice flour', 'Oat flour']},
    ]);
    const archived = makeRecipeVersionSummary({
      id: 'version-uuid-2',
      versionNumber: 2,
      derivedRole: 'archived',
    });
    const {findByText, queryByText, getByTestId} = await renderView({}, [
      makeRecipeVersionSummary(),
      archived,
    ]);
    expect(await findByText('2 cups Flour')).toBeTruthy();
    await openServingsSheet({findByText}, 4);
    await fireEvent.press(await findByText('2×'));
    expect(await findByText('4 cups Flour')).toBeTruthy();
    await fireEvent.press(await findByText('4 cups Flour'));
    expect(await findByText('Substitutions')).toBeTruthy();
    expect(await findByText('Rice flour, Oat flour')).toBeTruthy();
    expect(
      await findByText(
        'Tap an ingredient to mark it missing and see substitutions below.',
      ),
    ).toBeTruthy();
    // Switching the displayed version resets the missing set: the marks
    // are per-version ingredient ids and must not leak across versions.
    await fireEvent.press(getByTestId('switch-display-version-uuid-2'));
    expect(await findByText('4 cups Flour')).toBeTruthy();
    expect(queryByText('Substitutions')).toBeNull();
  });

  test('echoes a committed custom scale back as the selected scale value', async () => {
    const utils = await renderView();
    const {findByText, getByLabelText, queryByText} = utils;
    await openServingsSheet(utils, 4);
    // @spudly/ui 17 (#1067): there is no Custom field anymore — the
    // dynamic scale button replaces it. Landing the servings
    // stepper on a non-preset factor (4 -> 10 servings = 2.5x)
    // commits that factor, and the dynamic button carries it.
    for (let i = 0; i < 6; i += 1) {
      await fireEvent.press(getByLabelText('Increase Servings'));
    }
    // The servings actually apply: 4 * 2.5 = 10, so the flour
    // rescales by the same factor the scale selection reports.
    expect(await findByText('5 cups Flour')).toBeTruthy();
    // The dynamic button shows the committed value selected
    // instead of falling back to the ½× preset.
    expect(await findByText('2½×')).toBeTruthy();
    expect(queryByText('Custom')).toBeNull();
    expect(scaleSelected(utils, '½×')).toBe(false);
    expect(scaleSelected(utils, '2×')).toBe(false);
  });

  test('derives the scale when the servings stepper lands off-preset', async () => {
    const utils = await renderView();
    const {findByText, getByLabelText, getByText} = utils;
    await findByText('Test Recipe');
    await openServingsSheet(utils, 4);
    await fireEvent.press(getByLabelText('Increase Servings'));
    await fireEvent.press(getByLabelText('Increase Servings'));
    // 4 → 6 servings is a 1.5 ratio: no preset matches, so the
    // dynamic scale button carries the derived ratio as the
    // selected value, formatted with the precomposed fraction.
    expect(await findByText('1½×')).toBeTruthy();
    expect(scaleSelected({getByText}, '½×')).toBe(false);
  });

  test('passes the preset string through when a preset chip is chosen', async () => {
    const utils = await renderView();
    const {findByText} = utils;
    await openServingsSheet(utils, 4);
    await fireEvent.press(await findByText('2×'));
    expect(await findByText('4 cups Flour')).toBeTruthy();
    expect(scaleSelected(utils, '2×')).toBe(true);
    // The dynamic button stays at its resting label (3×, the preset
    // it replaced) for a preset selection (#1067).
    expect(await findByText('3×')).toBeTruthy();
  });

  test('derives the initial scale for servings starting on a preset', async () => {
    // Base servings 4 with the screen's servings already at 8: the 2×
    // preset is the selection, exactly as the old derivation had it.
    const utils = await renderView({}, undefined, 8);
    const {findByText} = utils;
    expect(await findByText('4 cups Flour')).toBeTruthy();
    await openServingsSheet(utils, 8);
    expect(scaleSelected(utils, '2×')).toBe(true);
    expect(await findByText('3×')).toBeTruthy();
  });

  test('derives the initial scale for servings starting off-preset', async () => {
    // Base servings 4 with the screen's servings already at 6: the
    // selection is the 1.5 ratio on the custom chip, not the ½× fallback.
    const utils = await renderView({}, undefined, 6);
    const {findByText} = utils;
    await openServingsSheet(utils, 6);
    expect(await findByText('1½×')).toBeTruthy();
    expect(scaleSelected(utils, '½×')).toBe(false);
  });

  test('renders the instruction steps', async () => {
    const {findByText} = await renderView();
    expect(await findByText('Mix dry ingredients')).toBeTruthy();
    expect(await findByText('Bake at 350°F')).toBeTruthy();
  });

  test('renders section headings, step titles, and ingredient group headings (#896)', async () => {
    const base = makeRecipeDetail();
    const {findByText} = await renderView({
        ingredients: [
          {
            id: 'i-h',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'heading',
            name: 'Dry goods',
            quantity: null,
            unit: null,
            notes: null,
            isOptional: false,
          },
          ...base.ingredients.map((ingredient, index) => ({
            ...ingredient,
            sortOrder: index + 1,
          })),
        ],
        instructions: [
          {
            id: 'ins-h',
            recipeVersionId: VERSION_ID,
            stepNumber: 1,
            kind: 'heading',
            title: null,
            body: 'For the crust',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
          {
            ...base.instructions[0]!,
            stepNumber: 2,
            title: 'Make the dough',
          },
          {...base.instructions[1]!, stepNumber: 3},
        ],
    });
    expect(await findByText('For the crust')).toBeTruthy();
    expect(await findByText('Make the dough')).toBeTruthy();
    expect(await findByText('Dry goods')).toBeTruthy();
    expect(await findByText('Mix dry ingredients')).toBeTruthy();
  });

  test('swaps the cook-log form for the button and saves through it', async () => {
    mockListCookLogs.mockResolvedValue([makeCookLog()]);
    const {recipe, findByText, queryByText} = await renderView();
    expect(await findByText('Turned out great')).toBeTruthy();
    await fireEvent.press(await findByText('Log a cook'));
    expect(await findByText('How did it go?')).toBeTruthy();
    expect(queryByText('Log a cook')).toBeNull();
    await fireEvent.press(await findByText('Save'));
    await waitFor(() => {
      expect(mockCreateCookLog).toHaveBeenCalledWith(recipe.id, VERSION_ID, {
        authorStarRating: null,
        notes: null,
      });
    });
  });

  test('closes the cook-log form when the displayed version changes', async () => {
    const archived = makeRecipeVersionSummary({
      id: 'version-uuid-2',
      versionNumber: 2,
      derivedRole: 'archived',
    });
    const {findByText, queryByText, getByTestId} = await renderView({}, [
      makeRecipeVersionSummary(),
      archived,
    ]);
    await fireEvent.press(await findByText('Log a cook'));
    expect(await findByText('How did it go?')).toBeTruthy();
    // The form saves against the displayed version, so switching versions
    // closes it instead of retargeting the entry.
    await fireEvent.press(getByTestId('switch-display-version-uuid-2'));
    expect(await findByText('Log a cook')).toBeTruthy();
    expect(queryByText('How did it go?')).toBeNull();
  });

  test('renders nutrition rows and refreshes the estimate', async () => {
    const {recipe, findByText} = await renderView();
    expect(await findByText('Per Serving')).toBeTruthy();
    expect(await findByText('250')).toBeTruthy();
    expect(await findByText('10g')).toBeTruthy();
    await fireEvent.press(await findByText('Refresh'));
    await waitFor(() => {
      expect(mockNutrition).toHaveBeenCalledWith(recipe.id, {refresh: true});
    });
  });

  test('renders the nutrition unavailable state with an estimate action', async () => {
    mockNutrition.mockResolvedValue(null);
    const {recipe, findByText} = await renderView();
    expect(await findByText('Nutrition is not available yet.')).toBeTruthy();
    await fireEvent.press(await findByText('Estimate nutrition'));
    await waitFor(() => {
      expect(mockNutrition).toHaveBeenCalledWith(recipe.id, {refresh: true});
    });
  });

  test('a failed nutrition estimate is handled, not an unhandled rejection (#345)', async () => {
    // The initial (cached) lookup finds nothing, and the forced estimate
    // fails the way the server's 502 does — the error text PostHog
    // captured as an unhandled rejection on Android.
    mockNutrition.mockImplementation(
      (_recipeId: string, options?: {refresh?: boolean}) =>
        options?.refresh
          ? Promise.reject(new Error('Failed to estimate nutrition'))
          : Promise.resolve(null),
    );
    const {findByText} = await renderView();
    expect(await findByText('Nutrition is not available yet.')).toBeTruthy();
    await fireEvent.press(await findByText('Estimate nutrition'));
    // The failure surfaces as a viewport-visible alert — the overview
    // action message sits at the top of the scroll view, far from the
    // nutrition panel at the end — and the unavailable state (with
    // its Estimate retry) stays in place.
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Could not refresh nutrition',
        'Please try again.',
      );
    });
    expect(await findByText('Nutrition is not available yet.')).toBeTruthy();
    expect(await findByText('Estimate nutrition')).toBeTruthy();
  });

  test('a failed nutrition refresh keeps the current estimate and shows feedback (#345)', async () => {
    mockNutrition.mockImplementation(
      (_recipeId: string, options?: {refresh?: boolean}) =>
        options?.refresh
          ? Promise.reject(new Error('Failed to estimate nutrition'))
          : Promise.resolve(nutritionFixture),
    );
    const {findByText} = await renderView();
    expect(await findByText('250')).toBeTruthy();
    await fireEvent.press(await findByText('Refresh'));
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Could not refresh nutrition',
        'Please try again.',
      );
    });
    // The previously loaded estimate is not discarded on failure.
    expect(await findByText('250')).toBeTruthy();
    expect(await findByText('Refresh')).toBeTruthy();
  });

  test('the sharing panel permalink action hands the URL to the RN Share sheet', async () => {
    const {findByText} = await renderView({visibility: 'public'});
    await fireEvent.press(await findByText('Share permalink'));
    expect(Share.share).toHaveBeenCalledWith({
      message: `${WEB_APP_BASE_URL}/recipe/recipe-uuid-1/test-recipe`,
    });
  });

  test('a restore failure that is not an Error falls back to the generic message', async () => {
    mockActivateVersion.mockRejectedValue('restore exploded');
    const candidate = makeRecipeVersionSummary({
      id: 'version-candidate-1',
      versionNumber: 2,
      derivedRole: 'candidate',
      changeSummary: 'Better crust',
    });
    const {findByText, getByLabelText, getAllByText} = await renderView({}, [
      makeRecipeVersionSummary(),
      candidate,
    ]);
    await fireEvent.press(getByLabelText('Restore version 2'));
    expect(await findByText('Restore this version?')).toBeTruthy();
    const restoreButtons = getAllByText('Restore');
    await fireEvent.press(restoreButtons[restoreButtons.length - 1]);
    expect(
      await findByText('Could not restore version: Restore failed'),
    ).toBeTruthy();
  });

  test('cancelling the restore confirmation closes it without restoring', async () => {
    const candidate = makeRecipeVersionSummary({
      id: 'version-candidate-1',
      versionNumber: 2,
      derivedRole: 'candidate',
      changeSummary: 'Better crust',
    });
    const {findByText, queryByText, getByLabelText, getByText} =
      await renderView({}, [makeRecipeVersionSummary(), candidate]);
    await fireEvent.press(getByLabelText('Restore version 2'));
    expect(await findByText('Restore this version?')).toBeTruthy();
    await fireEvent.press(getByText('Cancel'));
    await waitFor(() => {
      expect(queryByText('Restore this version?')).toBeNull();
    });
    expect(mockActivateVersion).not.toHaveBeenCalled();
  });

  test('pressing the viewer rating overlay opens log-a-cook instead of clearing the rating', async () => {
    const {findByText, getByLabelText} = await renderView({
      imageUrl: 'https://example.com/recipe.jpg',
      viewerRating: 4,
      viewerRatingIsStale: false,
    });
    // @spudly/ui 17 (#1067): the viewer's own rating shows on the
    // hero overlay as one press target; pressing it opens the
    // log-a-cook flow — the old press-again-to-clear star input
    // and its delete mutation are gone.
    await fireEvent.press(getByLabelText('Your rating'));
    expect(await findByText('How did it go?')).toBeTruthy();
    expect(mockDeleteRating).not.toHaveBeenCalled();
    expect(mockPutRating).not.toHaveBeenCalled();
  });

  test('pressing a missing ingredient again un-marks it and drops the substitutions', async () => {
    mockSubstitutions.mockResolvedValue([
      {ingredient: 'Flour', suggestions: ['Rice flour', 'Oat flour']},
    ]);
    const {findByText, queryByText} = await renderView();
    await fireEvent.press(await findByText('2 cups Flour'));
    expect(await findByText('Substitutions')).toBeTruthy();
    await fireEvent.press(await findByText('2 cups Flour'));
    await waitFor(() => {
      expect(queryByText('Substitutions')).toBeNull();
    });
  });

  test('re-derives the scale when servings change outside the scale controls', async () => {
    const utils = await renderView();
    const {findByText, getByTestId, getByText} = utils;
    await findByText('Test Recipe');
    await fireEvent.press(getByTestId('external-servings-6'));
    // 6 servings against a base of 4 is a 1.5 ratio with no preset,
    // so the dynamic scale button carries the re-derived value and
    // the flour rescales by the same factor.
    await openServingsSheet(utils, 6);
    expect(await findByText('1½×')).toBeTruthy();
    expect(await findByText('3 cups Flour')).toBeTruthy();
    expect(scaleSelected({getByText}, '½×')).toBe(false);
  });

  test('print press prints the displayed recipe', async () => {
    const {findByText, getByLabelText} = await renderView();
    await findByText('Test Recipe');
    await fireEvent.press(getByLabelText('Print recipe'));
    expect(Print.print).toHaveBeenCalledWith({
      html: expect.stringContaining('Test Recipe'),
    });
  });

  test('share press on a public recipe shares the permalink without minting a token', async () => {
    const {recipe, findByText, getByLabelText} = await renderView({
      visibility: 'public',
    });
    await findByText('Test Recipe');
    await fireEvent.press(getByLabelText('Share recipe'));
    const url = `${WEB_APP_BASE_URL}/recipe/${recipe.id}/test-recipe`;
    await waitFor(() => {
      expect(Share.share).toHaveBeenCalledWith(
        expect.objectContaining({title: 'Test Recipe', message: url, url}),
      );
    });
    expect(mockGetShareLink).not.toHaveBeenCalled();
  });

  test('share press on a private recipe mints a share token first', async () => {
    const {recipe, findByText, getByLabelText} = await renderView();
    await findByText('Test Recipe');
    await fireEvent.press(getByLabelText('Share recipe'));
    await waitFor(() => {
      expect(mockGetShareLink).toHaveBeenCalledWith(recipe.id);
    });
    const url = `${WEB_APP_BASE_URL}/recipe/${recipe.id}/test-recipe?t=share-token-123`;
    await waitFor(() => {
      expect(Share.share).toHaveBeenCalledWith(
        expect.objectContaining({message: url, url}),
      );
    });
  });

  test('a failed share press alerts instead of sharing', async () => {
    mockGetShareLink.mockRejectedValue(new Error('no link'));
    const {findByText, getByLabelText} = await renderView();
    await findByText('Test Recipe');
    await fireEvent.press(getByLabelText('Share recipe'));
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith('Could not share recipe');
    });
    expect(Share.share).not.toHaveBeenCalled();
  });

  test('maps the recipe tags into the overview', async () => {
    const {getAllByText} = await renderView({
      tags: [
        {
          id: 'tag-1',
          userId: 'user-uuid-1',
          name: 'Dinner',
          color: '#6366f1',
          isPreset: false,
        },
        {
          id: 'tag-2',
          userId: 'user-uuid-1',
          name: 'Spicy',
          color: '#ef4444',
          isPreset: false,
        },
      ],
    });
    expect(getAllByText('Dinner').length).toBeGreaterThan(0);
    expect(getAllByText('Spicy').length).toBeGreaterThan(0);
  });

  test('skipping the cook-log form closes it without saving', async () => {
    const {findByText, queryByText} = await renderView();
    await fireEvent.press(await findByText('Log a cook'));
    expect(await findByText('How did it go?')).toBeTruthy();
    await fireEvent.press(await findByText('Skip'));
    expect(await findByText('Log a cook')).toBeTruthy();
    expect(queryByText('How did it go?')).toBeNull();
    expect(mockCreateCookLog).not.toHaveBeenCalled();
  });

  test('shows owner warnings when the auth uid differs from the app user id (#877)', async () => {
    // Production's two id spaces: the session's user id is the
    // Supabase auth uid, the recipe's userId is the app `users.id`,
    // and /auth/me returns the app id. Ownership must be decided
    // against the /auth/me id — with the ids differing, the owner
    // still sees the owner-only recipe warnings. (Before the fix the
    // view compared recipe.userId to the session id and the warnings
    // never rendered for a real owner.)
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'auth-uid-9', email: 'test@example.com'}},
    });
    mockMe.mockResolvedValue({
      id: 'user-uuid-1',
      supabaseUid: 'auth-uid-9',
      email: 'test@example.com',
      displayName: 'Test User',
      isAdmin: false,
      createdAt: '2024-01-01T00:00:00.000Z',
    });
    const base = makeRecipeDetail();
    const {findByText} = await renderView({
      // No step references Flour: the unmentioned-ingredient
      // warning fires for the owner.
      instructions: [
        {...base.instructions[0]!, ingredientReferences: []},
      ],
    });
    expect(await findByText('Recipe warnings')).toBeTruthy();
  });
});

describe('RecipeDetailView remaining arms (#787 tranche C residuals)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    jest.spyOn(Alert, 'alert').mockReturnValue(undefined);
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-uuid-1', email: 'test@example.com'}},
    });
    mockListComments.mockResolvedValue([]);
    mockListCookLogs.mockResolvedValue([]);
    mockNutrition.mockResolvedValue(nutritionFixture);
    mockSubstitutions.mockResolvedValue([]);
    mockCreateVersion.mockResolvedValue(
      makeRecipeVersionSummary({id: 'version-draft-1'}),
    );
    mockActivateVersion.mockResolvedValue(undefined);
    mockPutRating.mockResolvedValue({});
    mockCreateCookLog.mockResolvedValue({});
    mockDeleteRating.mockResolvedValue({});
    mockGetShareLink.mockResolvedValue({shareToken: 'share-token-123'});
    jest
      .spyOn(Share, 'share')
      .mockResolvedValue({action: 'sharedAction', activityType: undefined});
  });

  test('a restore failure with a real Error shows its message', async () => {
    mockActivateVersion.mockRejectedValue(new Error('Version is locked'));
    const candidate = makeRecipeVersionSummary({
      id: 'version-candidate-1',
      versionNumber: 2,
      derivedRole: 'candidate',
      changeSummary: 'Better crust',
    });
    const {findByText, getByLabelText, getAllByText} = await renderView({}, [
      makeRecipeVersionSummary(),
      candidate,
    ]);
    await fireEvent.press(getByLabelText('Restore version 2'));
    expect(await findByText('Restore this version?')).toBeTruthy();
    const restoreButtons = getAllByText('Restore');
    await fireEvent.press(restoreButtons[restoreButtons.length - 1]);
    expect(
      await findByText('Could not restore version: Version is locked'),
    ).toBeTruthy();
  });

  test('the restore dialog uses the summary-less description when the version has no summary', async () => {
    const candidate = makeRecipeVersionSummary({
      id: 'version-candidate-1',
      versionNumber: 2,
      derivedRole: 'candidate',
      changeSummary: null,
    });
    const {findByText, getByLabelText} = await renderView({}, [
      makeRecipeVersionSummary(),
      candidate,
    ]);
    await fireEvent.press(getByLabelText('Restore version 2'));
    expect(
      await findByText(/v2 becomes the current version/),
    ).toBeTruthy();
  });

  test('a pending restore cannot be dismissed', async () => {
    let resolveActivate!: () => void;
    mockActivateVersion.mockImplementation(
      () =>
        new Promise<void>(resolve => {
          resolveActivate = resolve;
        }),
    );
    const candidate = makeRecipeVersionSummary({
      id: 'version-candidate-1',
      versionNumber: 2,
      derivedRole: 'candidate',
      changeSummary: 'Better crust',
    });
    const {findByText, queryByText, getByLabelText, getAllByText, getByText} =
      await renderView({}, [makeRecipeVersionSummary(), candidate]);
    await fireEvent.press(getByLabelText('Restore version 2'));
    expect(await findByText('Restore this version?')).toBeTruthy();
    const restoreButtons = getAllByText('Restore');
    await fireEvent.press(restoreButtons[restoreButtons.length - 1]);
    await waitFor(() => {
      expect(mockActivateVersion).toHaveBeenCalled();
    });
    await fireEvent.press(getByText('Cancel'));
    // Dismissal is blocked while the restore is in flight.
    expect(queryByText('Restore this version?')).toBeTruthy();
    await act(async () => {
      resolveActivate();
    });
    expect(await findByText('Version restored')).toBeTruthy();
  });

  test('renders without prep or cook times when both are absent', async () => {
    const {findByText, queryByText} = await renderView({
      prepTimeMin: null,
      cookTimeMin: null,
      totalTimeMin: null,
    });
    expect(await findByText('Test Recipe')).toBeTruthy();
    expect(queryByText(/min •/)).toBeNull();
  });

  test('renders the prep and cook time labels', async () => {
    const {findByText} = await renderView({});
    // The signed-in overview composes the host's prep (15m) and cook
    // (30m) labels into the total-time badge; the separate Prep/Cook
    // parts only render in the DS guest overview, which this host
    // never drives.
    expect(await findByText(/45 min/)).toBeTruthy();
  });

  test('warns the owner about an ingredient no step references', async () => {
    const {findByText} = await renderView({
      instructions: [
        {
          id: 'ins-1',
          recipeVersionId: VERSION_ID,
          stepNumber: 1,
          kind: 'step',
          title: null,
          body: 'Mix dry ingredients',
          estimatedDurationMin: null,
          ingredientReferences: ['i-1'],
        },
        {
          id: 'ins-2',
          recipeVersionId: VERSION_ID,
          stepNumber: 2,
          kind: 'step',
          title: null,
          body: 'Bake at 350°F',
          estimatedDurationMin: null,
          ingredientReferences: [],
        },
      ],
    });
    expect(
      await findByText(
        /is on the ingredient list, but no step mentions it\./,
        {},
        {timeout: 5000},
      ),
    ).toBeTruthy();
  });

  test('warns the owner about a step mentioning an unlisted ingredient', async () => {
    const {findByText} = await renderView({
      instructions: [
        {
          id: 'ins-1',
          recipeVersionId: VERSION_ID,
          stepNumber: 1,
          kind: 'step',
          title: null,
          body: 'Mix dry ingredients',
          estimatedDurationMin: null,
          ingredientReferences: ['i-1', 'i-2'],
        },
        {
          id: 'ins-2',
          recipeVersionId: VERSION_ID,
          stepNumber: 2,
          kind: 'step',
          title: null,
          body: 'Fold in the vanilla extract.',
          estimatedDurationMin: null,
          ingredientReferences: [],
        },
      ],
    });
    expect(
      await findByText(
        /mentions vanilla extract, which is not on the ingredient list\./,
        {},
        {timeout: 5000},
      ),
    ).toBeTruthy();
  });

  test('warns the owner about a preparation no step makes (#1083)', async () => {
    const {findByText} = await renderView({
      instructions: [
        {
          id: 'ins-1',
          recipeVersionId: VERSION_ID,
          stepNumber: 1,
          kind: 'step',
          title: null,
          body: 'Mix dry ingredients',
          estimatedDurationMin: null,
          ingredientReferences: ['i-1'],
        },
        {
          id: 'ins-2',
          recipeVersionId: VERSION_ID,
          stepNumber: 2,
          kind: 'step',
          title: null,
          body: 'Pour the sauce over the flour.',
          estimatedDurationMin: null,
          ingredientReferences: ['i-1'],
        },
      ],
    });
    expect(
      await findByText(
        /No step makes the sauce — the step that prepares it may be missing\./,
        {},
        {timeout: 5000},
      ),
    ).toBeTruthy();
  });
});
