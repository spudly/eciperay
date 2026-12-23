import {LANDING_HERO_TITLE, recordRecipeView} from '@eciperay/client';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {vi} from 'vitest';

import {recipeViewHistoryStorage} from '../lib/recipeViewHistoryStorage.js';
import {makeCookLog, makeRecipeDetail} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {makeQueryClient, renderWithProviders} from '../test/testUtils.js';

import {UnifiedLandingPage} from './UnifiedLandingPage.js';

const mockLogger = {
  trace: vi.fn(),
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {
    ...actual,
    useAnalyticsLogger: () => mockLogger,
  };
});

const API = 'http://localhost:8080';

describe('UnifiedLandingPage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  test('guest variant: hero + sign-in CTAs, public rail, and the five showcases', async () => {
    await renderWithProviders(<UnifiedLandingPage variant="guest" />, {
      withAuth: false,
    });
    expect(screen.getByText(LANDING_HERO_TITLE)).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Sign in'})).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.getByRole('link', {name: 'Sign up free'})).toHaveAttribute(
      'href',
      '/signup',
    );
    // The shared public rail (MSW serves "Shared Pasta").
    expect(await screen.findByText('Shared Pasta')).toBeInTheDocument();
    expect(screen.getByText('From the community')).toBeInTheDocument();
    // The five showcases, in array order (#832; cook mode carries
    // the #964 meal timeline as its headline). Query by heading:
    // the MCP showcase's title also repeats as body text in its
    // example, so a bare getByText is ambiguous for it.
    for (const title of [
      'Tweak',
      'Import from anywhere',
      'Meal planning',
      'Every dish, done at the same time',
      'Connect your assistant',
    ]) {
      expect(screen.getByRole('heading', {name: title})).toBeInTheDocument();
    }
    expect(
      screen.getByText(/single timeline/, {exact: false}),
    ).toBeInTheDocument();
  });

  test('signed-in variant: personalized lead over the same shared sections', async () => {
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
    });
    expect(screen.getByText('Welcome to Eciperay')).toBeInTheDocument();
    expect(screen.getByText('Recently viewed')).toBeInTheDocument();
    expect(
      await screen.findByText(
        'Nothing here yet — recipes you peek at will line up here for next time.',
      ),
    ).toBeInTheDocument();
    // No plan covers today in the default MSW world: no meal-plan lead.
    expect(screen.queryByText("Today's meal plan")).toBeNull();
    // Shared sections still render for signed-in users.
    expect(await screen.findByText('Shared Pasta')).toBeInTheDocument();
    expect(screen.getByText('Every dish, done at the same time')).toBeInTheDocument();
    // The guest hero does not render in this variant.
    expect(screen.queryByText(LANDING_HERO_TITLE)).toBeNull();
  });

  test("signed-in variant: today's meal plan leads when a plan covers today", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const plan = {
      id: 'plan-1',
      userId: 'user-uuid-1',
      title: 'Weeknight plan',
      notes: null,
      startsOn: null,
      endsOn: null,
      entryCount: 1,
      nutrition: null,
      goalProgress: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-02T00:00:00.000Z',
    };
    server.use(
      http.get(`${API}/api/meal-plans`, () => HttpResponse.json([plan])),
      http.get(`${API}/api/meal-plans/:id`, () =>
        HttpResponse.json({
          ...plan,
          entries: [
            {
              type: 'recipe',
              id: 'entry-1',
              recipeId: 'recipe-uuid-1',
              sortOrder: 0,
              quantity: 1,
              day: today,
              servingsToCook: 4,
              servingsToEat: 4,
              title: 'Planned Pasta',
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
        }),
      ),
    );
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
    });
    expect(await screen.findByText("Today's meal plan")).toBeInTheDocument();
    expect(await screen.findByText('Weeknight plan')).toBeInTheDocument();
    // The entry card renders the recipe twice as a link — image
    // link and title link — both pointing at the recipe.
    const entryLinks = await screen.findAllByRole('link', {
      name: /Planned Pasta/,
    });
    expect(entryLinks).toHaveLength(2);
    for (const entryLink of entryLinks) {
      expect(entryLink).toHaveAttribute(
        'href',
        '/recipes/recipe-uuid-1/planned-pasta',
      );
    }
  });

  test('signed-in variant: logs a cook from a recent recipe row', async () => {
    let submittedBody: unknown;
    server.use(
      http.post(
        `${API}/api/recipes/:id/versions/:versionId/cooks`,
        async ({request}) => {
          submittedBody = await request.json();
          return HttpResponse.json(makeCookLog(), {status: 201});
        },
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
    });
    await screen.findByText('Test Recipe');
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.click(screen.getByText('Save'));
    await waitFor(() => {
      expect(submittedBody).toEqual(
        expect.objectContaining({authorStarRating: 4}),
      );
    });
  });

  test('signed-in variant: logs a warning when pruning a missing recipe from view history fails', async () => {
    server.use(
      http.get(`${API}/api/recipes/:id`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'missing-recipe');
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('storage unavailable');
      });
    try {
      await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
        withAuth: false,
      });
      expect(
        await screen.findByText(
          'Nothing here yet — recipes you peek at will line up here for next time.',
        ),
      ).toBeInTheDocument();
      await waitFor(() => {
        expect(mockLogger.warn).toHaveBeenCalledWith(
          'failed to prune a missing recipe from view history',
          {error: 'storage unavailable'},
        );
      });
    } finally {
      setItemSpy.mockRestore();
    }
  });

  test('signed-in variant: closes the cook log form when its recipe leaves the recent list', async () => {
    const queryClient = makeQueryClient();
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
      queryClient,
    });
    await screen.findByText('Test Recipe');
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    // The recipe disappears from the recent list on refetch (its
    // fetch now 404s, so it is pruned): the open form's recipe is
    // gone and the host resets the open cook-log state.
    server.use(
      http.get(`${API}/api/recipes/:id`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );
    await act(async () => {
      await queryClient.invalidateQueries();
    });
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
    expect(
      await screen.findByText(
        'Nothing here yet — recipes you peek at will line up here for next time.',
      ),
    ).toBeInTheDocument();
  });

  test('signed-in variant: dismisses the cook log form via Skip', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
    });
    await screen.findByText('Test Recipe');
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Skip'));
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
  });

  test("signed-in variant: today's meal plan renders a meal entry with its recipe-count subtitle and meal link", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const plan = {
      id: 'plan-1',
      userId: 'user-uuid-1',
      title: 'Weeknight plan',
      notes: null,
      startsOn: null,
      endsOn: null,
      entryCount: 1,
      nutrition: null,
      goalProgress: null,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-02T00:00:00.000Z',
    };
    server.use(
      http.get(`${API}/api/meal-plans`, () => HttpResponse.json([plan])),
      http.get(`${API}/api/meal-plans/:id`, () =>
        HttpResponse.json({
          ...plan,
          entries: [
            {
              type: 'meal',
              id: 'entry-meal-1',
              mealId: 'meal-1',
              sortOrder: 0,
              quantity: 1,
              day: today,
              title: 'Family Dinner',
              memberCount: 4,
              recipeCount: 3,
              nutrition: null,
            },
          ],
        }),
      ),
    );
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
    });
    expect(await screen.findByText("Today's meal plan")).toBeInTheDocument();
    expect(await screen.findByText('3 recipes')).toBeInTheDocument();
    const entryLinks = await screen.findAllByRole('link', {
      name: /Family Dinner/,
    });
    expect(entryLinks.length).toBeGreaterThan(0);
    for (const entryLink of entryLinks) {
      expect(entryLink).toHaveAttribute('href', '/meals/meal-1');
    }
  });

  test('signed-in variant: recent subtitle falls back to total time when cook time is null', async () => {
    server.use(
      http.get(`${API}/api/recipes/:id`, ({params}) =>
        HttpResponse.json(
          makeRecipeDetail({
            id: String(params['id']),
            cookTimeMin: null,
            totalTimeMin: 45,
          }),
        ),
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
    });
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    expect(
      await screen.findByText('4 servings · 45 min · Satiety —'),
    ).toBeInTheDocument();
  });

  test('signed-in variant: recent subtitle omits the time segment when both times are null', async () => {
    server.use(
      http.get(`${API}/api/recipes/:id`, ({params}) =>
        HttpResponse.json(
          makeRecipeDetail({
            id: String(params['id']),
            cookTimeMin: null,
            totalTimeMin: null,
          }),
        ),
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
    });
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    expect(
      await screen.findByText('4 servings · Satiety —'),
    ).toBeInTheDocument();
  });

  test('signed-in variant: logs a prune warning stringified when the storage failure is not an Error', async () => {
    server.use(
      http.get(`${API}/api/recipes/:id`, () =>
        HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'missing-recipe');
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- exercises the host's String(error) fallback for non-Error failures
        throw 'storage unavailable';
      });
    try {
      await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
        withAuth: false,
      });
      await waitFor(() => {
        expect(mockLogger.warn).toHaveBeenCalledWith(
          'failed to prune a missing recipe from view history',
          {error: 'storage unavailable'},
        );
      });
    } finally {
      setItemSpy.mockRestore();
    }
  });

  test('signed-in variant: a save completing after its form was replaced does not close the replacement form', async () => {
    let resolveCreate!: (response: Response) => void;
    server.use(
      http.get(`${API}/api/recipes/:id`, ({params}) =>
        HttpResponse.json(
          params['id'] === 'recipe-uuid-2'
            ? makeRecipeDetail({id: 'recipe-uuid-2', title: 'Second Recipe'})
            : makeRecipeDetail(),
        ),
      ),
      http.post(
        `${API}/api/recipes/:id/versions/:versionId/cooks`,
        () =>
          new Promise<Response>(resolve => {
            resolveCreate = resolve;
          }),
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-2');
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
    });
    await screen.findByText('Test Recipe');
    await screen.findByText('Second Recipe');
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.click(screen.getByText('Save'));
    // Replace the open form with the second recipe's form while the
    // first save is still in flight: the first save's session token
    // is now stale, so its completion must not close this form.
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Second Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    await act(async () => {
      resolveCreate(HttpResponse.json(makeCookLog(), {status: 201}));
      await new Promise(resolve => {
        setTimeout(resolve, 50);
      });
    });
    // Give the stale save's onSuccess (invalidation + session check)
    // a chance to run, then assert the replacement form survived it.
    await waitFor(() => {
      expect(screen.getByText('How did it go?')).toBeInTheDocument();
    });
    expect(screen.getByText('Second Recipe')).toBeInTheDocument();
  });

  test('guest variant: a failed rail fetch shows the error view, and Try again recovers (#1229 tranche 5)', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let fetches = 0;
    server.use(
      http.get(`${API}/api/public/recipes`, () => {
        fetches += 1;
        if (fetches === 1) {
          return HttpResponse.json({error: 'Server error'}, {status: 500});
        }
        return HttpResponse.json([
          {
            id: 'public-recipe-1',
            slug: 'shared-pasta',
            title: 'Shared Pasta',
            description: 'A public recipe',
            servings: 4,
            prepTimeMin: 10,
            cookTimeMin: 25,
            imageUrl: null,
            visibility: 'public' as const,
            authorDisplayName: 'Chef Alex',
            updatedAt: '2024-01-01T00:00:00.000Z',
            tags: [],
            communityRating: null,
            satietyScore: null,
            nutritionStatus: null,
            calories: null,
            proteinG: null,
            carbsG: null,
            fatG: null,
          },
        ]);
      }),
    );
    await renderWithProviders(<UnifiedLandingPage variant="guest" />, {
      withAuth: false,
    });
    expect(
      await screen.findByText('Something went wrong'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('Try again'));
    // Recovery = the boundary clears and the page remounts with the
    // rail section rendered (its title is asserted on first load by
    // the guest test above; after a boundary remount the card title
    // is not a standalone text node in jsdom, so assert the section
    // and the refetch instead).
    await waitFor(() => {
      expect(screen.queryByText('Something went wrong')).toBeNull();
    });
    expect(
      await screen.findByText('From the community'),
    ).toBeInTheDocument();
    expect(fetches).toBeGreaterThanOrEqual(2);
    consoleError.mockRestore();
  });

  test('signed-in variant: Skip does not dismiss the cook log form while its save is pending', async () => {
    let resolveCreate!: (response: Response) => void;
    server.use(
      http.post(
        `${API}/api/recipes/:id/versions/:versionId/cooks`,
        () =>
          new Promise<Response>(resolve => {
            resolveCreate = resolve;
          }),
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<UnifiedLandingPage variant="signed-in" />, {
      withAuth: false,
    });
    await screen.findByText('Test Recipe');
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.click(screen.getByText('Save'));
    // The save is in flight: Skip is guarded and the form stays.
    await userEvent.click(screen.getByText('Skip'));
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
    resolveCreate(HttpResponse.json(makeCookLog(), {status: 201}));
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
  });
});
