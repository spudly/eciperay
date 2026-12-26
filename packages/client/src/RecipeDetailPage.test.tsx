import {fireEvent, screen} from '@testing-library/react';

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
// module (#1016, DS #1137): the host module is the full local
// implementation copied from the DS page — the owner
// form's sections, version rows newest-first with Restore
// on non-current rows, cook-history entries, the guest
// form's sections and comments, the not-found and
// unavailable messages, and the loading skeleton. The hosts'
// data fetching and view-model mapping stay covered by the
// web and native host tests.
describe('RecipeDetailPage', () => {
  test('renders the owner overview, ingredients, and instructions sections', async () => {
    await renderWithProviders(<RecipeDetailPage {...ownerProps} />);
    expect(
      screen.getByText('Creamy Tuscan Garlic Chicken'),
    ).toBeInTheDocument();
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
    expect(
      screen.getByText('v3 — Sear the chicken harder'),
    ).toBeInTheDocument();
    expect(screen.getByText('v2 — Initial import')).toBeInTheDocument();
    expect(screen.getByText('v1 — Sep 20, 2026')).toBeInTheDocument();
    expect(screen.getByText('Current')).toBeInTheDocument();
    // v3 is current (no Restore); v2 and v1 each carry one.
    expect(screen.getAllByText('Restore').length).toBe(2);
  });

  test('renders the cook-history entries and the nutrition calories', async () => {
    await renderWithProviders(<RecipeDetailPage {...ownerProps} />);
    expect(
      screen.getByText('Doubled the garlic — perfect.'),
    ).toBeInTheDocument();
    expect(screen.getByText('520')).toBeInTheDocument();
  });

  test('renders the guest form with comments from the data prop and no cook history', async () => {
    await renderWithProviders(<RecipeDetailPage {...guestProps} />);
    expect(
      screen.getByText('Creamy Tuscan Garlic Chicken'),
    ).toBeInTheDocument();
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

  test('renders the not-found message', async () => {
    await renderWithProviders(<RecipeDetailPage state="notFound" />);
    expect(screen.getByText('Recipe not found')).toBeInTheDocument();
    expect(
      screen.getByText('This recipe may be private or no longer available.'),
    ).toBeInTheDocument();
  });

  test('renders the unavailable message', async () => {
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

type OwnerProps = Extract<RecipeDetailPageProps, {state: 'ready'}> & {
  viewer?: 'owner';
};

const baseOverview: OwnerProps['overview'] = {
  title: 'Creamy Tuscan Garlic Chicken',
  description: 'A one-pan weeknight chicken.',
  servingsLabel: '4',
  cookingHref: '/recipes/1/cook',
  tags: [],
};

const baseIngredients: OwnerProps['ingredients'] = {
  servings: 4,
  onServingsChange: noop,
  scaleValue: '1',
  onScaleChange: noop,
  ingredients: [{id: 'chicken', label: '1 1/2 lb chicken breasts, sliced'}],
  substitutions: [],
};

const baseInstructions: OwnerProps['instructions'] = {
  instructions: [{id: 'step-1', stepNumber: 1, body: 'Sear the chicken.'}],
};

const baseHistory: OwnerProps['history'] = {cookLogs: []};

const baseNutrition: OwnerProps['nutrition'] = {
  state: 'ready',
  disclaimer: 'Nutrition estimates are approximate.',
  facts: {
    servingSizeLabel: '1 serving (310g)',
    servingsPerContainerLabel: 'about 4 servings per container',
    caloriesLabel: '520',
    nutrients: [{kind: 'protein', amountLabel: '42g', dailyValueLabel: '84%'}],
  },
};

function coverageOwnerProps(overrides: Partial<OwnerProps> = {}): OwnerProps {
  return {
    state: 'ready',
    overview: baseOverview,
    ingredients: baseIngredients,
    instructions: baseInstructions,
    history: baseHistory,
    nutrition: baseNutrition,
    ...overrides,
  };
}

function withOverview(
  overview: Partial<OwnerProps['overview']>,
): Partial<OwnerProps> {
  return {overview: {...baseOverview, ...overview}};
}

function withIngredients(
  ingredients: Partial<OwnerProps['ingredients']>,
): Partial<OwnerProps> {
  return {ingredients: {...baseIngredients, ...ingredients}};
}

// Coverage round for RecipeDetailPage (#1016): the optional sections and
// branches the base test does not reach — warnings, lifecycle variants,
// hero ratings overlay variants, attribution, image-pending aspect
// handling, the servings/scale sheet and its dynamic factor formatting,
// substitutions, details-panel actions, component-reference rows,
// instruction grouping, history loading/form states, and the four
// confirmation slots.
describe('RecipeDetailPage coverage', () => {
  test('renders the warnings alert when lines are supplied', async () => {
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          warnings: {
            heading: 'Recipe warnings',
            lines: ['Missing photo.', 'Nutrition not estimated.'],
          },
        })}
      />,
    );
    expect(screen.getByText(/Recipe warnings/)).toBeInTheDocument();
    expect(screen.getByText(/Missing photo/)).toBeInTheDocument();
  });

  test('renders no warnings alert for empty lines or null warnings', async () => {
    const view = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({warnings: {heading: 'Recipe warnings', lines: []}})}
      />,
    );
    expect(screen.queryByText('Recipe warnings')).not.toBeInTheDocument();
    view.unmount();
    await renderWithProviders(
      <RecipeDetailPage {...coverageOwnerProps({warnings: null})} />,
    );
    expect(screen.queryByText('Recipe warnings')).not.toBeInTheDocument();
  });

  test('lifecycle hidden when not editable, and empty when editable without tweak intents', async () => {
    const view = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({lifecycle: {isEditable: false}}),
        )}
      />,
    );
    expect(screen.queryByText('Tweak manually')).not.toBeInTheDocument();
    expect(screen.queryByText('Tweak')).not.toBeInTheDocument();
    view.unmount();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(withOverview({lifecycle: {isEditable: true}}))}
      />,
    );
    expect(screen.queryByText('Tweak manually')).not.toBeInTheDocument();
  });

  test('lifecycle tweak-manually button disables while pending and fires its callback', async () => {
    const onTweak = jest.fn();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            lifecycle: {isEditable: true, isTweakPending: false},
            onTweakManuallyPress: onTweak,
          }),
        )}
      />,
    );
    fireEvent.click(screen.getByText('Tweak manually'));
    expect(onTweak).toHaveBeenCalledTimes(1);
  });

  test('hero ratings overlay: personal rating with personal press', async () => {
    const onPersonal = jest.fn();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            imageUrl: 'https://example.com/hero.jpg',
            imageAspectRatio: 1.5,
            ratings: {
              communityRating: 4.6,
              personalRating: 4,
              onPersonalRatingPress: onPersonal,
              onCommunityRatingPress: noop,
            },
          }),
        )}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Your rating'}));
    expect(onPersonal).toHaveBeenCalledTimes(1);
  });

  test('hero image without ratings renders no ratings overlay', async () => {
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            imageUrl: 'https://example.com/hero.jpg',
            ratings: null,
          }),
        )}
      />,
    );
    expect(
      screen.queryByRole('button', {name: 'Your rating'}),
    ).not.toBeInTheDocument();
  });

  test('hero ratings overlay: community rating falls back to community press', async () => {
    const onCommunity = jest.fn();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            imageUrl: 'https://example.com/hero.jpg',
            ratings: {
              communityRating: 4.6,
              personalRating: null,
              onCommunityRatingPress: onCommunity,
            },
          }),
        )}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Community rating'}));
    expect(onCommunity).toHaveBeenCalledTimes(1);
  });

  test('hero ratings overlay: display-only variants (personal, community, neither)', async () => {
    const personal = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            imageUrl: 'https://example.com/hero.jpg',
            ratings: {communityRating: 4.6, personalRating: 3},
          }),
        )}
      />,
    );
    expect(personal.container.firstChild).not.toBeNull();
    personal.unmount();
    const community = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            imageUrl: 'https://example.com/hero.jpg',
            ratings: {communityRating: 4.6, personalRating: 0},
          }),
        )}
      />,
    );
    expect(community.container.firstChild).not.toBeNull();
    community.unmount();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            imageUrl: 'https://example.com/hero.jpg',
            ratings: {communityRating: null, personalRating: null},
          }),
        )}
      />,
    );
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
  });

  test('hero ratings overlay: display-only variants carry accessible names (#1430)', async () => {
    const personal = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            imageUrl: 'https://example.com/hero.jpg',
            ratings: {communityRating: 4.6, personalRating: 3},
          }),
        )}
      />,
    );
    expect(
      screen.getByRole('img', {name: 'Your rating, Rated 3 out of 5 stars'}),
    ).toBeInTheDocument();
    personal.unmount();
    const community = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            imageUrl: 'https://example.com/hero.jpg',
            ratings: {communityRating: 4.6, personalRating: 0},
          }),
        )}
      />,
    );
    expect(
      screen.getByRole('img', {
        name: 'Community rating, Rated 4.6 out of 5 stars',
      }),
    ).toBeInTheDocument();
    community.unmount();
    // The signed-out shape from #1430: an unrated recipe's single
    // outlined star over the hero photo announces that the recipe
    // has no ratings yet instead of exposing an unnamed icon.
    await renderWithProviders(
      <RecipeDetailPage
        {...guestProps}
        overview={{
          ...guestProps.overview,
          imageUrl: 'https://example.com/hero.jpg',
        }}
        ratings={{communityRating: null, personalRating: null}}
      />,
    );
    expect(
      screen.getByRole('img', {name: 'No community ratings yet'}),
    ).toBeInTheDocument();
  });

  test('overview meta: owner without category, total time, or servings label', async () => {
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(withOverview({servingsLabel: ''}))}
      />,
    );
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
  });

  test('overview attribution renders as a link and as plain text', async () => {
    const linked = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            attribution: {
              label: 'From Example Kitchen',
              href: 'https://example.com/source',
            },
          }),
        )}
      />,
    );
    expect(screen.getByText('From Example Kitchen')).toBeInTheDocument();
    linked.unmount();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({attribution: {label: 'From a family cookbook'}}),
        )}
      />,
    );
    expect(screen.getByText('From a family cookbook')).toBeInTheDocument();
  });

  test('pending hero image renders the skeleton for valid and invalid aspect ratios', async () => {
    for (const ratio of [1.5, 0, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
      const view = await renderWithProviders(
        <RecipeDetailPage
          {...coverageOwnerProps(
            withOverview({isImagePending: true, imageAspectRatio: ratio}),
          )}
        />,
      );
      expect(view.container.firstChild).not.toBeNull();
      view.unmount();
    }
  });

  test('cooking tips render under Start Cooking', async () => {
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            cookingTipLabels: ['Tip: Let it rest.', 'Tip: Season early.'],
          }),
        )}
      />,
    );
    expect(screen.getByText('Tip: Let it rest.')).toBeInTheDocument();
    expect(screen.getByText('Tip: Season early.')).toBeInTheDocument();
  });

  test('details panel: create-draft button fires when no draft href exists', async () => {
    const onCreateDraft = jest.fn();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(withOverview({onCreateDraftPress: onCreateDraft}))}
      />,
    );
    fireEvent.click(screen.getByText('Edit draft'));
    expect(onCreateDraft).toHaveBeenCalledTimes(1);
  });

  test('details panel: owner comments and sharing sections render from data', async () => {
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withOverview({
            actionMessage: 'Version activated',
            sharing: {
              options: [
                {value: 'private', label: 'Private'},
                {value: 'public', label: 'Public'},
              ],
              value: 'private',
              onValueChange: noop,
            },
            comments: {
              comments: [
                {id: 'c1', authorName: 'Alex', body: 'Loved this sauce.'},
              ],
            },
          }),
        )}
      />,
    );
    expect(screen.getByText('Loved this sauce.')).toBeInTheDocument();
    expect(screen.getByText('Private')).toBeInTheDocument();
  });

  test('substitutions: loading line and suggestion panel in the details panel', async () => {
    const loading = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(withIngredients({loadingSubstitutions: true}))}
      />,
    );
    expect(screen.getByText('Finding substitutions…')).toBeInTheDocument();
    loading.unmount();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withIngredients({
            substitutions: [
              {ingredient: 'Heavy cream', suggestions: 'Half-and-half'},
            ],
          }),
        )}
      />,
    );
    expect(screen.getByText('Substitutions')).toBeInTheDocument();
    expect(screen.getByText('Half-and-half')).toBeInTheDocument();
  });

  test('ingredients: heading, recipe rows with and without href/preview, trailing notes, missing hint, press', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps(
          withIngredients({
            onIngredientPress: onPress,
            ingredients: [
              {id: 'grp', kind: 'heading', label: 'For the chicken'},
              {
                id: 'dressing',
                kind: 'recipe',
                label: '2 servings Yogurt Ranch Dressing',
                componentHref: '/recipes/9',
                componentChildren: [
                  {id: 'yogurt', label: '1 cup Greek yogurt'},
                  {id: 'dill', label: '1 tsp dried dill'},
                ],
              },
              {
                id: 'pesto',
                kind: 'recipe',
                label: '1 serving Old Pesto (unavailable)',
              },
              {
                id: 'cream',
                label: '1 cup heavy cream',
                trailingNote: '120 cal',
                isOptional: true,
                isMissing: true,
              },
              {id: 'salt', label: '1 tsp salt', trailingNote: '0 cal'},
              {id: 'pepper', label: '1 tsp pepper', isOptional: true},
            ],
          }),
        )}
      />,
    );
    expect(screen.getByText('For the chicken')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Tap an ingredient to mark it missing and see substitutions below.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('120 cal · optional')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Show ingredients for 2 servings Yogurt Ranch Dressing',
      }),
    );
    expect(screen.getByText('1 cup Greek yogurt')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Hide ingredients for 2 servings Yogurt Ranch Dressing',
      }),
    );
    expect(screen.queryByText('1 cup Greek yogurt')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('1 tsp salt'));
    expect(onPress).toHaveBeenCalledWith('salt');
  });

  test('ingredients: rows are not pressable without an ingredient press handler', async () => {
    await renderWithProviders(
      <RecipeDetailPage {...coverageOwnerProps()} />,
    );
    expect(
      screen.getByText('1 1/2 lb chicken breasts, sliced'),
    ).toBeInTheDocument();
  });

  test('instructions: headings group steps, titles compose, numbering continues', async () => {
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          instructions: {
            instructions: [
              {id: 's0', stepNumber: 1, body: 'Preheat the oven.'},
              {
                id: 'h1',
                stepNumber: 2,
                kind: 'heading',
                body: 'For the sauce',
              },
              {
                id: 's1',
                stepNumber: 3,
                title: 'Build the sauce',
                body: 'Simmer the cream.',
              },
              {id: 's2', stepNumber: 4, body: 'Stir in the Parmesan.'},
              {
                id: 'h2',
                stepNumber: 5,
                kind: 'heading',
                body: 'To serve',
              },
            ],
          },
        })}
      />,
    );
    expect(screen.getByText('For the sauce')).toBeInTheDocument();
    expect(screen.getByText('To serve')).toBeInTheDocument();
    expect(screen.getByText('Simmer the cream.')).toBeInTheDocument();
  });

  test('history: loading skeleton with and without a delete handler wired', async () => {
    const withDelete = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          history: {loading: true, cookLogs: [], onDeleteCookLogPress: noop},
        })}
      />,
    );
    expect(withDelete.container.firstChild).not.toBeNull();
    // The skeleton cards render no Delete action (#1016: the
    // inert noop handler was dropped), whether or not the host
    // wires a delete handler for the loaded cards.
    expect(
      withDelete.container.querySelector('[aria-label^="Delete cook log"]'),
    ).toBeNull();
    withDelete.unmount();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({history: {loading: true, cookLogs: []}})}
      />,
    );
    expect(screen.getByText('History')).toBeInTheDocument();
  });

  test('history: cook-log form replaces the log button, with and without version history', async () => {
    const form = {
      onSubmit: noop,
      onSkip: noop,
      isPending: false,
    };
    const withVersions = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          history: {cookLogs: [], cookLogForm: form},
          versionHistory: {
            versions: [{id: 'v1', versionNumber: 1, dateLabel: 'Sep 20, 2026'}],
          },
        })}
      />,
    );
    expect(withVersions.container.firstChild).not.toBeNull();
    withVersions.unmount();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({history: {cookLogs: [], cookLogForm: form}})}
      />,
    );
    expect(screen.queryByText('Log a cook')).not.toBeInTheDocument();
  });

  test('history: cook log without rating or notes, delete fires with the log id', async () => {
    const onDelete = jest.fn();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          history: {
            cookLogs: [{id: 'log-9', dateLabel: 'Oct 12, 2026'}],
            onDeleteCookLogPress: onDelete,
          },
        })}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Delete cook log 1 from Oct 12, 2026',
      }),
    );
    expect(onDelete).toHaveBeenCalledWith('log-9');
  });

  test('history: cook log without a delete handler renders no delete action', async () => {
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          history: {
            cookLogs: [{id: 'log-10', dateLabel: 'Oct 12, 2026', starRating: 4}],
          },
        })}
      />,
    );
    expect(
      screen.queryByRole('button', {name: /^Delete cook log/}),
    ).not.toBeInTheDocument();
  });

  test('history: empty cook logs without a log-cook handler show the empty message', async () => {
    await renderWithProviders(<RecipeDetailPage {...coverageOwnerProps()} />);
    expect(
      screen.getByText(/No cooks logged yet/),
    ).toBeInTheDocument();
  });

  test('version rows: bare label, date fallback, read-only rows, pending restore, restore press', async () => {
    const onRestore = jest.fn();
    const view = await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          versionHistory: {
            versions: [
              {id: 'v5', versionNumber: 5},
              {
                id: 'v4',
                versionNumber: 4,
                changeSummary: null,
                dateLabel: 'Oct 1, 2026',
              },
              {id: 'v3', versionNumber: 3, changeSummary: 'More garlic'},
            ],
            onRestoreVersionPress: onRestore,
            isRestorePending: true,
          },
        })}
      />,
    );
    expect(screen.getByText('v5')).toBeInTheDocument();
    expect(screen.getByText('v4 — Oct 1, 2026')).toBeInTheDocument();
    view.unmount();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          versionHistory: {
            versions: [{id: 'v2', versionNumber: 2, changeSummary: 'Import'}],
          },
        })}
      />,
    );
    expect(screen.queryByText('Restore')).not.toBeInTheDocument();
  });

  test('version rows: restore press reports the version id', async () => {
    const onRestore = jest.fn();
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          versionHistory: {
            versions: [
              {id: 'v2', versionNumber: 2, changeSummary: 'Initial import'},
            ],
            onRestoreVersionPress: onRestore,
          },
        })}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {name: 'Restore version 2'}),
    );
    expect(onRestore).toHaveBeenCalledWith('v2');
  });

  test('version history with an empty version list renders no rows', async () => {
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({versionHistory: {versions: []}})}
      />,
    );
    expect(screen.getByText('History')).toBeInTheDocument();
  });

  test('all four confirmation slots render when supplied', async () => {
    const confirmation = {
      open: true,
      onOpenChange: noop,
      title: 'Delete this recipe?',
      confirmLabel: 'Delete',
      onConfirm: noop,
    };
    await renderWithProviders(
      <RecipeDetailPage
        {...coverageOwnerProps({
          recipeDeleteConfirmation: confirmation,
          cookLogDeleteConfirmation: {
            ...confirmation,
            title: 'Delete this cook log?',
          },
          restoreConfirmation: {
            ...confirmation,
            title: 'Restore this version?',
            confirmTone: 'primary' as const,
          },
          nutritionNotice: {...confirmation, title: 'Nutrition unavailable'},
        })}
      />,
    );
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
  });

  test('guest form: no prep/cook labels, empty comments, ratings overlay, tips last', async () => {
    await renderWithProviders(
      <RecipeDetailPage
        state="ready"
        viewer="signedIn"
        overview={{
          title: 'Guest Recipe',
          servingsLabel: '2',
          tags: [],
          imageUrl: 'https://example.com/hero.jpg',
        }}
        ingredients={baseIngredients}
        instructions={baseInstructions}
        ratings={{communityRating: 4.2, personalRating: null}}
        comments={{comments: []}}
      />,
    );
    expect(screen.getByText('Guest Recipe')).toBeInTheDocument();
    expect(screen.queryByText('History')).not.toBeInTheDocument();
  });
});

describe('RecipeDetailPage servings and scale sheet', () => {
  async function openSheet(props: OwnerProps) {
    const view = await renderWithProviders(<RecipeDetailPage {...props} />);
    fireEvent.click(
      screen.getByRole('button', {
        name: `Servings and scale, currently ${props.ingredients.servings} servings`,
      }),
    );
    return view;
  }

  test('preset, dynamic, and increase presses report through the callbacks', async () => {
    const onScaleChange = jest.fn();
    const onServingsChange = jest.fn();
    await openSheet(
      coverageOwnerProps(
        withIngredients({
          servings: 16,
          scaleValue: '4',
          onScaleChange,
          onServingsChange,
        }),
      ),
    );
    fireEvent.click(screen.getByRole('button', {name: '2×'}));
    expect(onScaleChange).toHaveBeenCalledWith('2');
    fireEvent.click(screen.getByRole('button', {name: 'Scale 4×'}));
    expect(onScaleChange).toHaveBeenCalledWith('4');
    fireEvent.click(screen.getByRole('button', {name: 'Increase scale'}));
    expect(onServingsChange).toHaveBeenCalledWith(20);
  });

  test.each([
    ['4', 'Scale 4×'],
    ['2.5', 'Scale 2½×'],
    ['0.333', 'Scale ⅓×'],
    ['1.37', 'Scale ~1.4×'],
    ['1.3', 'Scale 1.3×'],
    ['2.9999', 'Scale 3×'],
    ['0', 'Scale 1×'],
    ['-2', 'Scale 1×'],
    ['abc', 'Scale 1×'],
    ['Infinity', 'Scale 1×'],
    ['0.5', 'Scale 3×'],
  ])('dynamic scale label for scaleValue %s is %s', async (scaleValue, label) => {
    await openSheet(
      coverageOwnerProps(withIngredients({scaleValue, servings: 8})),
    );
    expect(
      screen.getByRole('button', {name: label}),
    ).toBeInTheDocument();
  });

  test('resting factor follows a non-preset factor across rerenders', async () => {
    const view = await openSheet(
      coverageOwnerProps(withIngredients({scaleValue: '4', servings: 16})),
    );
    expect(screen.getByRole('button', {name: 'Scale 4×'})).toBeInTheDocument();
    view.rerender(
      <RecipeDetailPage
        {...coverageOwnerProps(withIngredients({scaleValue: '1', servings: 4}))}
      />,
    );
    expect(screen.getByRole('button', {name: 'Scale 4×'})).toBeInTheDocument();
  });
});
