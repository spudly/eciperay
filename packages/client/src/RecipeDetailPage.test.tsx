import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {recipeDetailFixture} from './recipeDetailFixtures.js';
import {
  RecipeDetailPage,
  type RecipeDetailPageProps,
} from './RecipeDetailPage.js';

const noop = () => {
  /* noop */
};

const fixture = recipeDetailFixture;

const ownerProps: RecipeDetailPageProps = {
  state: 'ready',
  versionHistory: {
    versions: [
      {
        id: 'version-3',
        versionNumber: 3,
        changeSummary: 'Sear the chicken harder',
        dateLabel: 'Oct 12, 2026',
        isCurrent: true,
      },
      {
        id: 'version-2',
        versionNumber: 2,
        changeSummary: 'Initial import',
        dateLabel: 'Sep 28, 2026',
      },
      {id: 'version-1', versionNumber: 1, dateLabel: 'Sep 20, 2026'},
    ],
    onRestoreVersionPress: noop,
  },
  overview: {
    title: fixture.title,
    description:
      'A one-pan weeknight chicken in a garlicky cream sauce with sun-dried tomatoes and spinach.',
    prepTimeLabel: '15m',
    cookTimeLabel: '30m',
    categoryLabel: 'Chicken',
    totalTimeLabel: '45 min',
    servingsLabel: '4',
    cookingHref: '/recipes/1/cook',
    onPrintPress: noop,
    onSharePress: noop,
    editHref: '/recipes/1/edit',
    editDraftHref: '/recipes/1/edit-draft',
    onDeletePress: noop,
    lifecycle: {isEditable: true},
    onTweakManuallyPress: noop,
    tweakAiHref: '/recipes/1/tweak-ai',
    tags: [
      {id: 'dinner', name: 'Dinner', color: 'orange'},
      {id: 'chicken', name: 'Chicken', color: 'indigo'},
      {id: 'one-pan', name: 'One pan', color: 'teal'},
    ],
    ratings: {
      communityRating: 4.6,
      personalRating: 4,
      onCommunityRatingPress: noop,
      onPersonalRatingPress: noop,
    },
  },
  ingredients: {
    servings: 4,
    onServingsChange: noop,
    scaleValue: '1',
    onScaleChange: noop,
    ingredients: [
      {id: 'chicken', label: '1 1/2 lb chicken breasts, sliced'},
      {id: 'garlic', label: '4 garlic cloves, minced'},
      {id: 'heavy-cream', label: '1 cup heavy cream'},
    ],
    onIngredientPress: noop,
    substitutions: [],
  },
  instructions: {
    instructions: fixture.steps.map((body, i) => ({
      id: `step-${i + 1}`,
      stepNumber: i + 1,
      body,
    })),
  },
  history: {
    cookLogs: [
      {
        id: 'log-1',
        dateLabel: 'Oct 12, 2026',
        starRating: 5,
        notes: 'Doubled the garlic — perfect.',
      },
    ],
    onLogCookPress: noop,
    onDeleteCookLogPress: noop,
  },
  nutrition: {
    state: 'ready',
    facts: {
      servingSizeLabel: '1 serving (310g)',
      servingsPerContainerLabel: 'about 4 servings per container',
      caloriesLabel: '520',
      nutrients: [
        {kind: 'totalFat', amountLabel: '31g', dailyValueLabel: '40%'},
        {kind: 'protein', amountLabel: '42g', dailyValueLabel: '84%'},
      ],
    },
    disclaimer:
      'I estimated these values from the ingredient list; they are approximate.',
    onRefreshPress: noop,
  },
};

const guestProps: RecipeDetailPageProps = {
  state: 'ready',
  viewer: 'signedOut',
  overview: {
    title: fixture.title,
    description:
      'A one-pan weeknight chicken in a garlicky cream sauce with sun-dried tomatoes and spinach.',
    prepTimeLabel: '15m',
    cookTimeLabel: '30m',
    servingsLabel: '4',
    tags: [{id: 'dinner', name: 'Dinner', color: 'orange'}],
  },
  ingredients: {
    servings: 4,
    onServingsChange: noop,
    scaleValue: '1',
    onScaleChange: noop,
    ingredients: [{id: 'chicken', label: '1 1/2 lb chicken breasts, sliced'}],
    onIngredientPress: noop,
    substitutions: [],
  },
  instructions: {
    instructions: fixture.steps.map((body, i) => ({
      id: `step-${i + 1}`,
      stepNumber: i + 1,
      body,
    })),
  },
  comments: {
    comments: [
      {
        id: 'comment-1',
        authorName: 'Jamie',
        body: 'Made this last night — the sauce is excellent.',
      },
    ],
  },
};

// Dedicated tests for the migrated RecipeDetailPage host
// module (#1016, DS #1137; the DS page's coverage is its
// manual test steps, RecipeDetailPage.test.steps.md — the
// owner section's cases 5–6 and the guest section's cases
// 3 and 7 among them — plus the DS contract test's rendered
// states), written directly in the client package's Jest
// setup (renderWithProviders from pageTestUtils, jest-dom
// matchers): the host module renders the DS page view with
// the props passed straight through — the owner form's
// overview, ingredients, and instructions sections, the
// version rows newest-first with the Current marker and
// Restore actions on the non-current rows, the cook-history
// entries, the guest form's shared sections with its
// comments rendered from the data prop, the DS-owned
// not-found and unavailable messages, and the loading
// skeleton with no real recipe content. The hosts' data
// fetching, mutations, and view-model mapping stay covered
// by web's RecipeDetailPage / RecipeDetailHost /
// RecipeGuestHost tests and native's RecipeDetailScreen /
// RecipeDetailView tests.
describe('RecipeDetailPage', () => {
  test('renders the owner overview, ingredients, and instructions sections', async () => {
    await renderWithProviders(<RecipeDetailPage {...ownerProps} />);
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
    expect(
      screen.getByText(
        'A one-pan weeknight chicken in a garlicky cream sauce with sun-dried tomatoes and spinach.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Ingredients')).toBeInTheDocument();
    expect(
      screen.getByText('1 1/2 lb chicken breasts, sliced'),
    ).toBeInTheDocument();
    expect(screen.getByText('Instructions')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Season the chicken and sear in a large skillet until golden, about 5 minutes per side. Set aside.',
      ),
    ).toBeInTheDocument();
  });

  test('renders the version rows with the Current marker and Restore on non-current rows', async () => {
    await renderWithProviders(<RecipeDetailPage {...ownerProps} />);
    expect(screen.getByText('v3 — Sear the chicken harder')).toBeInTheDocument();
    expect(screen.getByText('v2 — Initial import')).toBeInTheDocument();
    expect(screen.getByText('v1 — Sep 20, 2026')).toBeInTheDocument();
    expect(screen.getByText('Current')).toBeInTheDocument();
    // v3 is current (no Restore); v2 and v1 each carry one.
    expect(screen.getAllByText('Restore').length).toBe(2);
  });

  test('renders the cook-history entries and the nutrition calories', async () => {
    await renderWithProviders(<RecipeDetailPage {...ownerProps} />);
    expect(screen.getByText('Doubled the garlic — perfect.')).toBeInTheDocument();
    expect(screen.getByText('520')).toBeInTheDocument();
  });

  test('renders the guest form with comments from the data prop and no cook history', async () => {
    await renderWithProviders(<RecipeDetailPage {...guestProps} />);
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
    expect(
      screen.getByText('Made this last night — the sauce is excellent.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Doubled the garlic — perfect.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('v3 — Sear the chicken harder'),
    ).not.toBeInTheDocument();
  });

  test('renders the DS-owned not-found message', async () => {
    await renderWithProviders(<RecipeDetailPage state="notFound" />);
    expect(screen.getByText('Recipe not found')).toBeInTheDocument();
    expect(
      screen.getByText('This recipe may be private or no longer available.'),
    ).toBeInTheDocument();
  });

  test('renders the DS-owned unavailable message', async () => {
    await renderWithProviders(<RecipeDetailPage state="unavailable" />);
    expect(screen.getByText('Recipe unavailable')).toBeInTheDocument();
    expect(
      screen.getByText('This recipe link is invalid or has expired.'),
    ).toBeInTheDocument();
  });

  test('loading renders the skeleton with no real recipe content', async () => {
    await renderWithProviders(<RecipeDetailPage state="loading" />);
    expect(
      screen.queryByText('Creamy Tuscan Garlic Chicken'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Recipe not found')).not.toBeInTheDocument();
  });
});
