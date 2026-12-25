import {act, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {useState} from 'react';
import {vi} from 'vitest';
import type {
  RecipeDetail,
  RecipeRatingSummary,
  RecipeVersionSummary,
} from '@eciperay/types';

import {eciperay} from '../lib/api.js';
import {
  makeCookLog,
  makeRecipeDetail,
  makeRecipeVersionSummary,
} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {RecipeDetailHost} from './RecipeDetailHost.js';

/**
 * The page's stateful shell, minus its queries: servings and version selection
 * live here exactly as the page holds them, so version switches and scaling
 * flow through the host the way they do in the page.
 */
const Harness = ({
  recipe,
  versions,
  isImagePending,
}: {
  recipe: RecipeDetail;
  versions: RecipeVersionSummary[];
  isImagePending?: boolean;
}) => {
  const [servings, setServings] = useState<number | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState(recipe.versionId);
  const displayRecipe =
    selectedVersionId === recipe.versionId
      ? recipe
      : {...recipe, versionId: selectedVersionId};
  const currentServings = servings ?? displayRecipe.servings;

  return (
    <RecipeDetailHost
      recipe={recipe}
      displayRecipe={displayRecipe}
      isImagePending={isImagePending}
      versions={versions}
      onSelectVersion={setSelectedVersionId}
      currentServings={currentServings}
      scaleFactor={currentServings / displayRecipe.servings}
      onServingsChange={setServings}
    />
  );
};

const renderHost = async (
  overrides: Partial<RecipeDetail> = {},
  versions: RecipeVersionSummary[] = [makeRecipeVersionSummary()],
  locale?: 'en-XA',
  isImagePending?: boolean,
) => {
  const recipe = makeRecipeDetail(overrides);
  const utils = await renderWithProviders(
    <Harness
      recipe={recipe}
      versions={versions}
      isImagePending={isImagePending}
    />,
    {locale},
  );
  return {recipe, ...utils};
};

describe('RecipeDetailHost', () => {
  describe('image pending (#879)', () => {
    test('renders the overview with the image pending', async () => {
      // The pending flag crosses to the DS page's overview (its
      // skeleton hero); the rest of the overview renders as usual.
      await renderHost(
        {imageUrl: null},
        [makeRecipeVersionSummary()],
        undefined,
        true,
      );
      expect(await screen.findByText('Start Cooking')).toBeInTheDocument();
    });
  });

  describe('tips (#635)', () => {
    test('shows the version tips under Start Cooking', async () => {
      await renderHost({
        tips: ['Let it rest for juicier meat', 'Season generously'],
      });
      expect(
        await screen.findByText('Tip: Let it rest for juicier meat'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Tip: Season generously'),
      ).toBeInTheDocument();
    });

    test('renders no tip line when the version has no tips', async () => {
      await renderHost();
      expect(await screen.findByText('Start Cooking')).toBeInTheDocument();
      expect(screen.queryByText(/^Tip:/)).not.toBeInTheDocument();
    });
  });

  describe('lifecycle actions', () => {
    test('shows tweak actions for editable recipes', async () => {
      await renderHost();
      expect(await screen.findByText('Tweak manually')).toBeInTheDocument();
      expect(screen.getByText('Tweak')).toBeInTheDocument();
    });


    test('restores a non-current version only after confirmation and shows the action message (#936)', async () => {
      const activate = vi
        .spyOn(eciperay.versions, 'activate')
        .mockResolvedValue(makeRecipeDetail());
      await renderHost({}, [
        makeRecipeVersionSummary(),
        makeRecipeVersionSummary({
          id: 'v2',
          versionNumber: 2,
          derivedRole: 'candidate',
          changeSummary: 'More spice',
        }),
      ]);
      // The history row renders; pressing Restore opens the
      // confirmation and restores nothing yet.
      expect(await screen.findByText('v2 — More spice')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Restore version 2'}),
      );
      expect(
        await screen.findByText('Restore this version?'),
      ).toBeInTheDocument();
      expect(activate).not.toHaveBeenCalled();
      await userEvent.click(screen.getByRole('button', {name: 'Restore'}));
      expect(activate).toHaveBeenCalledWith('recipe-uuid-1', 'v2');
      expect(await screen.findByText('Version restored')).toBeInTheDocument();
    });

    test('marks the current version in the history and gives it no Restore action (#936)', async () => {
      await renderHost({}, [
        makeRecipeVersionSummary({versionNumber: 2}),
        makeRecipeVersionSummary({
          id: 'v1',
          versionNumber: 1,
          derivedRole: 'archived',
        }),
      ]);
      expect(await screen.findByText('Current')).toBeInTheDocument();
      expect(
        screen.queryByRole('button', {name: 'Restore version 2'}),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', {name: 'Restore version 1'}),
      ).toBeInTheDocument();
    });


    test('offers restore for a previously active version (#417)', async () => {
      const activate = vi
        .spyOn(eciperay.versions, 'activate')
        .mockResolvedValue(makeRecipeDetail());
      await renderHost({}, [
        makeRecipeVersionSummary({versionNumber: 2}),
        makeRecipeVersionSummary({
          id: 'v1',
          versionNumber: 1,
          derivedRole: 'archived',
        }),
      ]);
      await userEvent.click(
        await screen.findByRole('button', {name: 'Restore version 1'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Restore'}),
      );
      expect(activate).toHaveBeenCalledWith('recipe-uuid-1', 'v1');
    });


    test('cancelling the restore confirmation restores nothing (#936)', async () => {
      const activate = vi
        .spyOn(eciperay.versions, 'activate')
        .mockResolvedValue(makeRecipeDetail());
      await renderHost({}, [
        makeRecipeVersionSummary(),
        makeRecipeVersionSummary({
          id: 'v2',
          versionNumber: 2,
          derivedRole: 'draft',
        }),
      ]);
      await userEvent.click(
        await screen.findByRole('button', {name: 'Restore version 2'}),
      );
      await userEvent.click(await screen.findByText('Cancel'));
      await waitFor(() => {
        expect(
          screen.queryByText('Restore this version?'),
        ).not.toBeInTheDocument();
      });
      expect(activate).not.toHaveBeenCalled();
    });

    test('shows the server error in the restore confirmation when restoring fails (#418)', async () => {
      vi.spyOn(eciperay.versions, 'activate').mockRejectedValue(
        new Error('Server rejected the change'),
      );
      await renderHost({}, [
        makeRecipeVersionSummary(),
        makeRecipeVersionSummary({
          id: 'v2',
          versionNumber: 2,
          derivedRole: 'candidate',
          changeSummary: 'More spice',
        }),
      ]);
      await userEvent.click(
        await screen.findByRole('button', {name: 'Restore version 2'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Restore'}),
      );
      // The failure surfaces inside the still-open dialog, not silently.
      expect(
        await screen.findByText(
          'Could not restore version: Server rejected the change',
        ),
      ).toBeInTheDocument();
      expect(screen.getByText('Restore this version?')).toBeInTheDocument();
    });


    test('the ratings overlay opens log-a-cook and never saves a rating from the page (#418)', async () => {
      const putRating = vi
        .spyOn(eciperay.recipes, 'putRating')
        .mockRejectedValue(new Error('Server rejected the change'));
      // @spudly/ui 17 (#1067): the detail page no longer carries a
      // star input or a rating mutation — the #418 rating-save
      // error surface went with it. The hero overlay's press opens
      // the log-a-cook form, where the rating is entered.
      await renderHost({
        imageUrl: 'https://example.com/recipe.jpg',
        communityRating: {average: 4.4, count: 12, hasStaleRatings: false},
      });
      await userEvent.click(
        await screen.findByRole('button', {name: 'Community rating'}),
      );
      expect(await screen.findByText('How did it go?')).toBeInTheDocument();
      expect(putRating).not.toHaveBeenCalled();
      expect(
        screen.queryByText(/Could not save your rating/),
      ).not.toBeInTheDocument();
    });

    test('a second action message is not cleared by the first message timer (#418)', async () => {
      vi.useFakeTimers({shouldAdvanceTime: true});
      // @spudly/ui 17 (#1067) removed the rating mutation that used
      // to produce the first message; both messages now come from
      // the tweak-manually mutation, which exercises the same
      // showActionMessage timer path.
      const createVersion = vi
        .spyOn(eciperay.versions, 'create')
        .mockRejectedValueOnce(new Error('first failure'))
        .mockRejectedValue(new Error('second failure'));
      try {
        const user = userEvent.setup({advanceTimers: vi.advanceTimersByTime});
        await renderHost({}, [
          makeRecipeVersionSummary({
            id: 'v2',
            versionNumber: 2,
            derivedRole: 'candidate',
            changeSummary: 'More spice',
          }),
        ]);
        await user.click(await screen.findByText('Tweak manually'));
        expect(
          await screen.findByText(
            'Could not create a new version: first failure',
          ),
        ).toBeInTheDocument();
        act(() => {
          vi.advanceTimersByTime(2000);
        });
        await user.click(screen.getByText('Tweak manually'));
        expect(
          await screen.findByText(
            'Could not create a new version: second failure',
          ),
        ).toBeInTheDocument();
        // Past the first message's 2.5s dismissal deadline but before
        // the second message's own: the second message must survive —
        // without the timer cancellation it was cleared here.
        act(() => {
          vi.advanceTimersByTime(1000);
        });
        expect(
          screen.getByText('Could not create a new version: second failure'),
        ).toBeInTheDocument();
        act(() => {
          vi.advanceTimersByTime(1600);
        });
        expect(
          screen.queryByText('Could not create a new version: second failure'),
        ).not.toBeInTheDocument();
      } finally {
        createVersion.mockRestore();
        vi.useRealTimers();
      }
    });


    test('tweak manually creates a version and selects it', async () => {
      server.use(
        http.post('http://localhost:8080/api/recipes/:id/versions', () =>
          HttpResponse.json(
            makeRecipeVersionSummary({
              id: 'version-draft-1',
              versionNumber: 2,
              derivedRole: 'draft',
              isEditable: true,
              childVersionCount: 0,
            }),
            {status: 201},
          ),
        ),
      );
      const onSelectVersion = vi.fn();
      const recipe = makeRecipeDetail();
      await renderWithProviders(
        <RecipeDetailHost
          recipe={recipe}
          displayRecipe={recipe}
          versions={[makeRecipeVersionSummary()]}
          onSelectVersion={onSelectVersion}
          currentServings={recipe.servings}
          scaleFactor={1}
          onServingsChange={() => {}}
        />,
      );
      await userEvent.click(await screen.findByText('Tweak manually'));
      await waitFor(() => {
        expect(onSelectVersion).toHaveBeenCalledWith('version-draft-1');
      });
    });

    test('shows the server error when tweak manually fails (#418)', async () => {
      const create = vi
        .spyOn(eciperay.versions, 'create')
        .mockRejectedValue(
          new Error('Server rejected the change'),
        );
      await renderHost();
      await userEvent.click(await screen.findByText('Tweak manually'));
      expect(
        await screen.findByText(
          'Could not create a new version: Server rejected the change',
        ),
      ).toBeInTheDocument();
      // The create-draft tests below share this method through MSW.
      create.mockRestore();
    });
  });


  describe('cook history', () => {
    test('renders cook log entries with their ratings', async () => {
      await renderHost();
      expect(await screen.findByText('Turned out great')).toBeInTheDocument();
      expect(screen.getByLabelText('4 stars')).toBeInTheDocument();
      expect(screen.getByText('Log a cook')).toBeInTheDocument();
    });

    test('renders the cook-log form heading from the en-XA Lingui catalog (#465)', async () => {
      server.use(
        http.get(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
          () => HttpResponse.json([]),
        ),
      );
      await renderHost({}, [makeRecipeVersionSummary()], 'en-XA');
      await userEvent.click(await screen.findByText('Log a cook'));
      expect(await screen.findByText('How did it go?~')).toBeInTheDocument();
    });

    test('shows the empty state when no cooks exist', async () => {
      server.use(
        http.get(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
          () => HttpResponse.json([]),
        ),
      );
      await renderHost();
      expect(
        await screen.findByText(/No cooks logged yet/),
      ).toBeInTheDocument();
    });

    test('logs a cook through the cook-log form slot', async () => {
      server.use(
        http.get(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
          () => HttpResponse.json([]),
        ),
      );
      server.use(
        http.post(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
          () => HttpResponse.json(makeCookLog(), {status: 201}),
        ),
      );
      await renderHost();
      await userEvent.click(await screen.findByText('Log a cook'));
      // Scope the form's controls to the form itself: the page's own
      // "Your rating" input carries the same star labels, so unscoped
      // queries match both rating controls.
      const formTitle = await screen.findByText('How did it go?');
      const form = within(formTitle.parentElement as HTMLElement);
      await userEvent.click(
        form.getByRole('radio', {name: 'Rate 5 out of 5 stars'}),
      );
      await userEvent.type(
        form.getByPlaceholderText('Notes from this cook — what worked, what to change next time (optional)'),
        'Quick weeknight cook',
      );
      await userEvent.click(form.getByText('Save'));
      await waitFor(() => {
        expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
      });
      expect(screen.getByText('Log a cook')).toBeInTheDocument();
    });

    test('dismisses the cook log form via Skip', async () => {
      await renderHost();
      await userEvent.click(await screen.findByText('Log a cook'));
      await userEvent.click(await screen.findByText('Skip'));
      await waitFor(() => {
        expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
      });
    });

    test('deletes a cook log entry after confirmation (#266)', async () => {
      let deleted = false;
      server.use(
        http.get(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
          () => HttpResponse.json(deleted ? [] : [makeCookLog()]),
        ),
        http.delete(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks/:cookLogId',
          () => {
            deleted = true;
            return new HttpResponse(null, {status: 204});
          },
        ),
      );
      await renderHost();
      await userEvent.click(
        await screen.findByRole('button', {name: /Delete cook log 1 from/}),
      );
      // The confirmation dialog is up; nothing is deleted yet.
      expect(await screen.findByText('Confirm delete')).toBeInTheDocument();
      expect(deleted).toBe(false);
      expect(screen.getByText('Turned out great')).toBeInTheDocument();
      await userEvent.click(screen.getByText('Confirm delete'));
      await waitFor(() => {
        expect(screen.queryByText('Turned out great')).not.toBeInTheDocument();
      });
      expect(deleted).toBe(true);
      expect(
        await screen.findByText(/No cooks logged yet/),
      ).toBeInTheDocument();
    });

    test('cancelling the delete confirmation keeps the entry (#266)', async () => {
      await renderHost();
      await userEvent.click(
        await screen.findByRole('button', {name: /Delete cook log 1 from/}),
      );
      await userEvent.click(await screen.findByText('Cancel'));
      await waitFor(() => {
        expect(screen.queryByText('Confirm delete')).not.toBeInTheDocument();
      });
      expect(screen.getByText('Turned out great')).toBeInTheDocument();
    });

    test('surfaces an error when deleting a cook log fails (#266)', async () => {
      server.use(
        http.delete(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks/:cookLogId',
          () => HttpResponse.json({error: 'Server exploded'}, {status: 500}),
        ),
      );
      await renderHost();
      await userEvent.click(
        await screen.findByRole('button', {name: /Delete cook log 1 from/}),
      );
      await userEvent.click(await screen.findByText('Confirm delete'));
      expect(
        await screen.findByText(/Could not delete entry/),
      ).toBeInTheDocument();
      // The entry stays listed on failure.
      expect(screen.getByText('Turned out great')).toBeInTheDocument();
    });

    test('renders cook logs without ratings or notes', async () => {
      server.use(
        http.get(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
          () =>
            HttpResponse.json([
              makeCookLog({authorStarRating: null, notes: null}),
            ]),
        ),
      );
      await renderHost();
      // Scoped to the cook log's own date: the version-history row for
      // the current version also renders a 2024 date label (#936).
      expect(await screen.findByText(/Jan 15, 2024/)).toBeInTheDocument();
      expect(screen.queryByLabelText('4 stars')).not.toBeInTheDocument();
    });
  });
  describe('nutrition (#354)', () => {
    const nutritionPayload = {
      servings: 4,
      calories: 250,
      proteinG: 10,
      carbsG: 30,
      fatG: 8,
      fiberG: 2,
      sugarG: null,
      sodiumMg: 400,
      disclaimer: 'Estimates only',
    };

    test('a failed estimate shows a viewport-visible dialog and keeps the unavailable state', async () => {
      server.use(
        http.get(
          'http://localhost:8080/api/recipes/:id/ai/nutrition',
          ({request}) =>
            new URL(request.url).searchParams.get('refresh') === 'true'
              ? HttpResponse.json(
                  {error: 'Failed to estimate nutrition'},
                  {status: 502},
                )
              : HttpResponse.json(null),
        ),
      );
      await renderHost();
      expect(
        await screen.findByText('Nutrition is not available yet.'),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByText('Estimate nutrition'));
      // The failure surfaces in a modal dialog — not the overview
      // action message at the top of the scroll view, which clears
      // after 2.5s far from the nutrition panel (#354).
      expect(
        await screen.findByText('Could not refresh nutrition'),
      ).toBeInTheDocument();
      expect(screen.getByText('Please try again.')).toBeInTheDocument();
      // The unavailable state (with its Estimate retry) stays in place.
      expect(
        screen.getByText('Nutrition is not available yet.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Estimate nutrition')).toBeInTheDocument();
      // The dialog stays up until dismissed.
      await userEvent.click(screen.getByText('OK'));
      await waitFor(() => {
        expect(
          screen.queryByText('Could not refresh nutrition'),
        ).not.toBeInTheDocument();
      });
    });

    test('a failed refresh shows the dialog and keeps the current estimate', async () => {
      let refreshAttempts = 0;
      server.use(
        http.get(
          'http://localhost:8080/api/recipes/:id/ai/nutrition',
          ({request}) => {
            if (new URL(request.url).searchParams.get('refresh') === 'true') {
              refreshAttempts += 1;
              return refreshAttempts === 1
                ? HttpResponse.json(
                    {error: 'Failed to estimate nutrition'},
                    {status: 502},
                  )
                : HttpResponse.json({...nutritionPayload, calories: 300});
            }
            return HttpResponse.json(nutritionPayload);
          },
        ),
      );
      await renderHost();
      expect(await screen.findByText('250')).toBeInTheDocument();
      await userEvent.click(screen.getByText('Refresh'));
      expect(
        await screen.findByText('Could not refresh nutrition'),
      ).toBeInTheDocument();
      expect(screen.getByText('Please try again.')).toBeInTheDocument();
      // The previously loaded estimate is not discarded on failure.
      expect(screen.getByText('250')).toBeInTheDocument();
      expect(screen.getByText('Refresh')).toBeInTheDocument();
      // The refreshing flag is cleared on failure: after dismissing
      // the dialog, Refresh runs again and the new estimate lands.
      await userEvent.click(screen.getByText('OK'));
      await waitFor(() => {
        expect(
          screen.queryByText('Could not refresh nutrition'),
        ).not.toBeInTheDocument();
      });
      await userEvent.click(screen.getByText('Refresh'));
      expect(await screen.findByText('300')).toBeInTheDocument();
      expect(refreshAttempts).toBe(2);
    });

    test('a stale refresh failure for a previous recipe does not open the dialog', async () => {
      let rejectFirstRefresh!: (error: Error) => void;
      const firstRefreshPromise = new Promise<never>((_, reject) => {
        rejectFirstRefresh = reject;
      });
      let resolveSecondRefresh!: (value: typeof nutritionPayload) => void;
      const secondRefreshPromise = new Promise<typeof nutritionPayload>(
        resolve => {
          resolveSecondRefresh = resolve;
        },
      );
      let refreshCalls = 0;
      const nutritionSpy = vi
        .spyOn(eciperay.ai, 'nutrition')
        .mockImplementation((_recipeId, options) => {
          if (!options?.refresh) {
            return Promise.resolve(nutritionPayload) as never;
          }
          refreshCalls += 1;
          return (
            refreshCalls === 1 ? firstRefreshPromise : secondRefreshPromise
          ) as never;
        });
      try {
        const recipeB = makeRecipeDetail({
          id: 'recipe-uuid-2',
          title: 'Second Recipe',
        });
        const versions = [makeRecipeVersionSummary()];
        const view = await renderWithProviders(
          <Harness
            recipe={makeRecipeDetail()}
            versions={versions}
          />,
        );
        expect(await screen.findByText('250')).toBeInTheDocument();
        await userEvent.click(screen.getByText('Refresh'));
        expect(nutritionSpy).toHaveBeenCalledWith('recipe-uuid-1', {
          refresh: true,
        });
        view.rerender(
          <Harness
            recipe={recipeB}
            versions={versions}
          />,
        );
        // Re-query inside waitFor: the rerender's suspense layers
        // settle in sequence and can replace the title's DOM node
        // between a findBy resolution and its assertion, and the
        // wake can exceed the default 1s budget under CI load.
        await waitFor(
          () => {
            expect(screen.getByText('Second Recipe')).toBeInTheDocument();
          },
          {timeout: 5000},
        );
        // Start a refresh for the second recipe and keep it pending.
        await userEvent.click(await screen.findByText('Refresh'));
        expect(nutritionSpy).toHaveBeenCalledWith('recipe-uuid-2', {
          refresh: true,
        });
        expect(await screen.findByText('Refreshing…')).toBeInTheDocument();
        await act(async () => {
          rejectFirstRefresh(new Error('Failed to estimate nutrition'));
        });
        // The first recipe's failure must not surface on the second
        // recipe, and it must not clear the second refresh's busy
        // state either.
        expect(
          screen.queryByText('Could not refresh nutrition'),
        ).not.toBeInTheDocument();
        expect(screen.getByText('Refreshing…')).toBeInTheDocument();
        // The second refresh still completes normally afterwards.
        await act(async () => {
          resolveSecondRefresh({...nutritionPayload, calories: 300});
        });
        expect(await screen.findByText('300')).toBeInTheDocument();
        expect(screen.getByText('Refresh')).toBeInTheDocument();
      } finally {
        nutritionSpy.mockRestore();
      }
    });
  });
});

describe('RecipeDetailHost (#798 tranche A)', () => {
  // Several suites above spy on eciperay methods without restoring
  // them; these tests need the real client (MSW) or their own spies,
  // so every mock is restored around each test in this block.
  beforeEach(() => {
    vi.restoreAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const withRatings = (
    recipe: RecipeDetail,
    summary: Partial<RecipeRatingSummary>,
  ): RecipeDetail =>
    Object.assign(recipe, summary) as RecipeDetail;

  const renderDirect = async (
    recipe: RecipeDetail,
    displayRecipe: RecipeDetail,
    overrides: {
      versions?: RecipeVersionSummary[];
      currentServings?: number;
      onServingsChange?: (servings: number) => void;
    } = {},
  ) =>
    renderWithProviders(
      <RecipeDetailHost
        recipe={recipe}
        displayRecipe={displayRecipe}
        versions={overrides.versions ?? [makeRecipeVersionSummary()]}
        onSelectVersion={() => {}}
        currentServings={overrides.currentServings ?? displayRecipe.servings}
        scaleFactor={
          (overrides.currentServings ?? displayRecipe.servings) /
          displayRecipe.servings
        }
        onServingsChange={overrides.onServingsChange ?? (() => {})}
      />,
    );

  describe('current-user layer fallback (#1229 coverage)', () => {
    test('renders the page with no current user when the profile read fails', async () => {
      // The current-user layer's error fallback settles the host with
      // no profile: the page renders its sections and no owner
      // warnings, exactly as the old failed query presented.
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      server.use(
        http.get('http://localhost:8080/api/auth/me', () =>
          HttpResponse.json({error: 'Server exploded'}, {status: 500}),
        ),
      );
      const recipe = makeRecipeDetail();
      await renderDirect(recipe, recipe);
      expect(await screen.findByText('Start Cooking')).toBeInTheDocument();
      expect(screen.queryByText('Recipe warnings')).not.toBeInTheDocument();
    });
  });

  describe('ratings', () => {
    test('shows the community rating on the hero overlay and opens log-a-cook on press', async () => {
      const putRating = vi.spyOn(eciperay.recipes, 'putRating');
      const recipe = withRatings(
        makeRecipeDetail({imageUrl: 'https://example.com/recipe.jpg'}),
        {
          communityRating: {average: 4.4, count: 12, hasStaleRatings: true},
          viewerRating: null,
          viewerRatingIsStale: false,
        },
      );
      await renderDirect(recipe, recipe);
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      // @spudly/ui 17 (#1067): the ratings treatment is one press
      // target over the hero image carrying the rating's accessible
      // name; the stars are a display, not an input.
      await userEvent.click(
        screen.getByRole('button', {name: 'Community rating'}),
      );
      expect(await screen.findByText('How did it go?')).toBeInTheDocument();
      expect(putRating).not.toHaveBeenCalled();
    });

    test('pressing the viewer rating overlay opens log-a-cook instead of clearing the rating', async () => {
      const deleteRating = vi.spyOn(eciperay.recipes, 'deleteRating');
      const recipe = withRatings(
        makeRecipeDetail({imageUrl: 'https://example.com/recipe.jpg'}),
        {
          communityRating: null,
          viewerRating: 4,
          viewerRatingIsStale: false,
        },
      );
      await renderDirect(recipe, recipe);
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Your rating'}),
      );
      expect(await screen.findByText('How did it go?')).toBeInTheDocument();
      expect(deleteRating).not.toHaveBeenCalled();
    });
  });

  describe('restore and delete error surfaces', () => {
    test('shows the fallback text when restoring fails with a non-Error rejection', async () => {
      vi.spyOn(eciperay.versions, 'activate').mockRejectedValue('nope');
      await renderHost({}, [
        makeRecipeVersionSummary(),
        makeRecipeVersionSummary({
          id: 'v2',
          versionNumber: 2,
          derivedRole: 'candidate',
        }),
      ]);
      await userEvent.click(
        await screen.findByRole('button', {name: 'Restore version 2'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Restore'}),
      );
      expect(
        await screen.findByText('Could not restore version: Restore failed'),
      ).toBeInTheDocument();
    });

    test('shows the server error in the delete confirmation when deleting fails', async () => {
      vi.spyOn(eciperay.recipes, 'delete').mockRejectedValue(
        new Error('Delete blocked by server'),
      );
      await renderHost();
      await userEvent.click(
        await screen.findByRole('button', {name: 'Delete'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Confirm delete'}),
      );
      expect(
        await screen.findByText(
          'Could not delete recipe: Delete blocked by server',
        ),
      ).toBeInTheDocument();
      // The recipe stays on screen behind the still-open dialog.
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });

    test('shows the fallback text when deleting fails with a non-Error rejection', async () => {
      vi.spyOn(eciperay.recipes, 'delete').mockRejectedValue('nope');
      await renderHost();
      await userEvent.click(
        await screen.findByRole('button', {name: 'Delete'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Confirm delete'}),
      );
      expect(
        await screen.findByText(
          'Could not delete recipe: Recipe deletion failed',
        ),
      ).toBeInTheDocument();
    });

    test('warns that deleting a component recipe leaves its parents showing it as unavailable (#1063)', async () => {
      await renderHost({
        usedIn: [
          {recipeId: 'parent-1', title: 'Parent Soup'},
          {recipeId: 'parent-2', title: 'Parent Pie'},
        ],
      });
      await userEvent.click(
        await screen.findByRole('button', {name: 'Delete'}),
      );
      expect(
        await screen.findByText(
          'Delete "Test Recipe"? It is used as a component in 2 recipe(s): Parent Soup, Parent Pie. Those recipes will show it as unavailable.',
        ),
      ).toBeInTheDocument();
    });

    test('cancelling the delete confirmation deletes nothing', async () => {
      const deleteRecipe = vi.spyOn(eciperay.recipes, 'delete');
      await renderHost();
      await userEvent.click(
        await screen.findByRole('button', {name: 'Delete'}),
      );
      await userEvent.click(await screen.findByText('Cancel'));
      await waitFor(() => {
        expect(
          screen.queryByText('Confirm delete'),
        ).not.toBeInTheDocument();
      });
      expect(deleteRecipe).not.toHaveBeenCalled();
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });

    test('a pending recipe delete cannot be dismissed', async () => {
      let resolveDelete!: (response: Response) => void;
      let deleteFired = false;
      server.use(
        http.delete('http://localhost:8080/api/recipes/:id', () => {
          deleteFired = true;
          return new Promise<Response>(resolve => {
            resolveDelete = resolve;
          });
        }),
      );
      await renderHost();
      await userEvent.click(
        await screen.findByRole('button', {name: 'Delete'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Confirm delete'}),
      );
      await waitFor(() => {
        expect(deleteFired).toBe(true);
      });
      await userEvent.keyboard('{Escape}');
      expect(
        await screen.findByText('Delete "Test Recipe"?'),
      ).toBeInTheDocument();
      resolveDelete(new Response(null, {status: 204}));
      // Once the mutation settles, dismissal works again. (On success
      // the host navigates away rather than closing the dialog itself;
      // in this harness the page stays mounted, so Escape is what
      // proves the guard lifted.)
      await waitFor(() => {
        expect(
          screen.queryByRole('button', {name: 'Deleting…'}),
        ).not.toBeInTheDocument();
      });
      await userEvent.keyboard('{Escape}');
      await waitFor(() => {
        expect(
          screen.queryByText('Delete "Test Recipe"?'),
        ).not.toBeInTheDocument();
      });
    });

    test('deleting still succeeds when the view-history cleanup fails', async () => {
      localStorage.setItem(
        'eciperay:recipe-view-history',
        JSON.stringify([{recipeId: 'recipe-uuid-1', viewedAt: 1}]),
      );
      const realSetItem = Storage.prototype.setItem;
      const setItem = vi
        .spyOn(Storage.prototype, 'setItem')
        .mockImplementation(function (
          this: Storage,
          key: string,
          value: string,
        ) {
          if (key === 'eciperay:recipe-view-history') {
            throw new Error('storage quota exceeded');
          }
          return realSetItem.call(this, key, value);
        });
      const deleteRecipe = vi.spyOn(eciperay.recipes, 'delete');
      try {
        await renderHost();
        await userEvent.click(
          await screen.findByRole('button', {name: 'Delete'}),
        );
        await userEvent.click(
          await screen.findByRole('button', {name: 'Confirm delete'}),
        );
        await waitFor(() => {
          expect(deleteRecipe).toHaveBeenCalledWith('recipe-uuid-1');
        });
        // The server delete succeeded, so the storage failure is
        // swallowed: no error surfaces in the dialog.
        await waitFor(() => {
          expect(
            screen.queryByText(/Could not delete recipe/),
          ).not.toBeInTheDocument();
        });
      } finally {
        setItem.mockRestore();
        localStorage.clear();
      }
    });

    test('shows the fallback text when deleting a cook log fails with a non-Error rejection', async () => {
      vi.spyOn(eciperay.cookLogs, 'remove').mockRejectedValue('nope');
      await renderHost();
      await userEvent.click(
        await screen.findByRole('button', {name: /Delete cook log 1 from/}),
      );
      await userEvent.click(await screen.findByText('Confirm delete'));
      expect(
        await screen.findByText('Could not delete entry: Failed to delete entry'),
      ).toBeInTheDocument();
      expect(screen.getByText('Turned out great')).toBeInTheDocument();
    });
  });

  describe('ingredients, servings, and scale', () => {
    test('marks an ingredient missing, shows substitutions, and unmarks it', async () => {
      const substitutions = vi.spyOn(eciperay.ai, 'substitutions');
      await renderHost();
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();

      await userEvent.click(screen.getByText(/2 cups Flour/));
      expect(await screen.findByText('Soy sauce, Miso')).toBeInTheDocument();
      expect(substitutions).toHaveBeenCalledWith('recipe-uuid-1', ['Flour']);

      await userEvent.click(screen.getByText(/2 cups Flour/));
      await waitFor(() => {
        expect(screen.queryByText('Soy sauce, Miso')).not.toBeInTheDocument();
      });
    });

    test('scales with the stepper and the scale presets', async () => {
      await renderHost();
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();

      // @spudly/ui 17 (#1067): the stepper and scale presets live
      // in the DS servings sheet — open it via the servings badge.
      await userEvent.click(
        screen.getByRole('button', {
          name: 'Servings and scale, currently 4 servings',
        }),
      );
      await userEvent.click(
        screen.getByRole('button', {name: 'Increase Servings'}),
      );
      expect(await screen.findByText(/2 ½ cups Flour/)).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', {name: '2×'}));
      expect(await screen.findByText(/4 cups Flour/)).toBeInTheDocument();
    });

    test('resets the missing set and the cook-log form when the displayed version changes', async () => {
      const recipe = makeRecipeDetail();
      const view = await renderDirect(recipe, recipe);
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(screen.getByText(/2 cups Flour/));
      expect(await screen.findByText('Soy sauce, Miso')).toBeInTheDocument();
      await userEvent.click(screen.getByText('Log a cook'));
      expect(await screen.findByText('How did it go?')).toBeInTheDocument();

      // The page switches the displayed version: per-version state
      // (missing marks, the open form) must not leak across.
      const nextVersion = {
        ...recipe,
        versionId: 'version-uuid-2',
        servings: 6,
      };
      view.rerender(
        <RecipeDetailHost
          recipe={recipe}
          displayRecipe={nextVersion}
          versions={[makeRecipeVersionSummary()]}
          onSelectVersion={() => {}}
          currentServings={6}
          scaleFactor={1}
          onServingsChange={() => {}}
        />,
      );
      // The version change suspends the cook-logs layer, so the
      // reset commit can land after the default 1s budget under
      // CI runner load — 5s budget, as in the stale-refresh test
      // above.
      await waitFor(
        () => {
          expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
        },
        {timeout: 5000},
      );
      expect(screen.queryByText('Soy sauce, Miso')).not.toBeInTheDocument();
    });

    test('re-derives the scale selection when servings move without a selection', async () => {
      const recipe = makeRecipeDetail();
      const view = await renderDirect(recipe, recipe, {currentServings: 4});
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();

      // Servings changed by the parent (not through the host's own
      // scale/servings callbacks): the render-time adjustment
      // re-derives the selection for the servings that apply.
      view.rerender(
        <RecipeDetailHost
          recipe={recipe}
          displayRecipe={recipe}
          versions={[makeRecipeVersionSummary()]}
          onSelectVersion={() => {}}
          currentServings={5}
          scaleFactor={5 / 4}
          onServingsChange={() => {}}
        />,
      );
      expect(await screen.findByText(/2 ½ cups Flour/)).toBeInTheDocument();

      // A new base (a version with different servings) re-derives too.
      const rebased = {...recipe, servings: 8};
      view.rerender(
        <RecipeDetailHost
          recipe={recipe}
          displayRecipe={rebased}
          versions={[makeRecipeVersionSummary()]}
          onSelectVersion={() => {}}
          currentServings={8}
          scaleFactor={1}
          onServingsChange={() => {}}
        />,
      );
      expect(await screen.findByText(/2 cups Flour/)).toBeInTheDocument();
    });
  });

  describe('owner warnings', () => {
    test('shows unmentioned, missing, and collective-mention warnings to the owner', async () => {
      // The owner is identified by the APP user id from /auth/me,
      // not the session's auth uid (#877): the test session's id is
      // 'user-1' (the auth uid in setup.ts), so the profile and the
      // recipe carry a distinct app id — the production shape.
      server.use(
        http.get('http://localhost:8080/api/auth/me', () =>
          HttpResponse.json({
            id: 'app-user-1',
            supabaseUid: 'user-1',
            email: 'test@example.com',
            displayName: 'Test User',
            isAdmin: true,
            createdAt: '2024-01-01T00:00:00.000Z',
          }),
        ),
      );
      const base = makeRecipeDetail();
      const recipe = makeRecipeDetail({
        userId: 'app-user-1',
        instructions: [
          // Step 1 links Flour (i-1) only: Salt stays unreferenced,
          // which is what the unmentioned-ingredient warning reads.
          {...base.instructions[0]!, ingredientReferences: ['i-1']},
          base.instructions[1]!,
          {
            id: 'ins-3',
            recipeVersionId: 'version-uuid-1',
            stepNumber: 3,
            kind: 'step',
            title: null,
            body: 'Add the garlic and stir',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
        ],
      });
      await renderDirect(recipe, recipe);
      expect(await screen.findByText('Recipe warnings')).toBeInTheDocument();
      // The DS alert composes the warning lines into one text block;
      // assert all three kinds land in it.
      const alertText =
        [...document.querySelectorAll('*')]
          .map(element => element.textContent ?? '')
          .find(text => text.includes('Salt is on the ingredient list')) ??
        '';
      expect(alertText).toContain(
        'Salt is on the ingredient list, but no step mentions it.',
      );
      expect(alertText).toContain(
        'Step 3 mentions garlic, which is not on the ingredient list.',
      );
      expect(alertText).toContain(
        'Step 1 refers to dry ingredients collectively — name each ingredient in the step instead.',
      );
    });

    test('shows a missing-step warning to the owner (#1083)', async () => {
      server.use(
        http.get('http://localhost:8080/api/auth/me', () =>
          HttpResponse.json({
            id: 'app-user-1',
            supabaseUid: 'user-1',
            email: 'test@example.com',
            displayName: 'Test User',
            isAdmin: true,
            createdAt: '2024-01-01T00:00:00.000Z',
          }),
        ),
      );
      const base = makeRecipeDetail();
      const recipe = makeRecipeDetail({
        userId: 'app-user-1',
        instructions: [
          {...base.instructions[0]!, ingredientReferences: ['i-1']},
          {
            id: 'ins-2',
            recipeVersionId: 'version-uuid-1',
            stepNumber: 2,
            kind: 'step',
            title: null,
            body: 'Pour the sauce over the flour.',
            estimatedDurationMin: null,
            ingredientReferences: ['i-1'],
          },
        ],
      });
      await renderDirect(recipe, recipe);
      expect(await screen.findByText('Recipe warnings')).toBeInTheDocument();
      const alertText =
        [...document.querySelectorAll('*')]
          .map(element => element.textContent ?? '')
          .find(text => text.includes('No step makes the sauce')) ?? '';
      expect(alertText).toContain(
        'No step makes the sauce — the step that prepares it may be missing.',
      );
    });
  });

  describe('share and print', () => {
    const stubClipboard = (impl: () => Promise<void>) => {
      const writeText = vi.fn().mockImplementation(impl);
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {writeText},
      });
      return writeText;
    };
    const stubShare = (impl: () => Promise<void>) => {
      const share = vi.fn().mockImplementation(impl);
      Object.assign(navigator, {share});
      return share;
    };
    afterEach(() => {
      delete (navigator as {share?: unknown}).share;
    });

    test('copies the share link for a public recipe', async () => {
      const writeText = stubClipboard(() => Promise.resolve());
      await renderHost({visibility: 'public'});
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Share recipe'}),
      );
      expect(
        await screen.findByText('Share link copied to clipboard'),
      ).toBeInTheDocument();
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(writeText.mock.calls[0]?.[0]).toContain('/recipe/recipe-uuid-1/');
    });

    test('fetches a share token before copying the link for a private recipe', async () => {
      const writeText = stubClipboard(() => Promise.resolve());
      server.use(
        http.post(
          'http://localhost:8080/api/recipes/:id/sharing/share-link',
          () =>
            HttpResponse.json({
              visibility: 'private',
              shareToken: 'tok-123',
              shareGrants: [],
            }),
        ),
      );
      await renderHost();
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Share recipe'}),
      );
      expect(
        await screen.findByText('Share link copied to clipboard'),
      ).toBeInTheDocument();
      expect(writeText.mock.calls[0]?.[0]).toContain('tok-123');
    });

    test('reports a completed native share', async () => {
      stubClipboard(() => Promise.resolve());
      stubShare(() => Promise.resolve());
      await renderHost({visibility: 'public'});
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Share recipe'}),
      );
      expect(await screen.findByText('Recipe shared')).toBeInTheDocument();
    });

    test('stays silent when the native share is aborted', async () => {
      stubClipboard(() => Promise.resolve());
      stubShare(() =>
        Promise.reject(new DOMException('cancelled', 'AbortError')),
      );
      await renderHost({visibility: 'public'});
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Share recipe'}),
      );
      // Give the share attempt time to settle: neither the shared nor
      // the failure message may appear after an abort.
      await act(async () => {
        await new Promise(resolve => {
          setTimeout(resolve, 50);
        });
      });
      expect(screen.queryByText('Recipe shared')).not.toBeInTheDocument();
      expect(
        screen.queryByText('Could not share recipe'),
      ).not.toBeInTheDocument();
    });

    test('reports when sharing fails outright', async () => {
      stubClipboard(() => Promise.reject(new Error('clipboard denied')));
      stubShare(() => Promise.reject(new Error('share unsupported')));
      await renderHost({visibility: 'public'});
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Share recipe'}),
      );
      expect(
        await screen.findByText('Could not share recipe'),
      ).toBeInTheDocument();
    });

    test('copies the permalink from the sharing section', async () => {
      const writeText = stubClipboard(() => Promise.resolve());
      await renderHost({visibility: 'public'});
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(
        await screen.findByRole('button', {name: 'Copy'}),
      );
      expect(
        await screen.findByText('Permalink copied'),
      ).toBeInTheDocument();
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(writeText.mock.calls[0]?.[0]).toContain('/recipe/recipe-uuid-1/');
    });

    test('prints the recipe into a print frame', async () => {
      await renderHost();
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', {name: 'Print recipe'}),
      );
      await waitFor(() => {
        const frame = document.querySelector('iframe');
        expect(frame?.getAttribute('srcdoc')).toContain('Test Recipe');
      });
    });
  });

  describe('edit links and pending guards', () => {
    test('links to the draft editor when the displayed version is an editable draft', async () => {
      const recipe = makeRecipeDetail({versionId: 'version-draft-1'});
      await renderDirect(recipe, recipe, {
        versions: [
          makeRecipeVersionSummary({
            id: 'version-draft-1',
            derivedRole: 'draft',
            isEditable: true,
            isContentLocked: false,
          }),
          makeRecipeVersionSummary(),
        ],
      });
      expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
      expect(
        screen.getByRole('link', {name: 'Edit draft'}),
      ).toHaveAttribute(
        'href',
        '/recipes/recipe-uuid-1/versions/version-draft-1/edit',
      );
    });

    test('Skip does not dismiss the cook-log form while its save is pending', async () => {
      let resolveCreate!: (response: Response) => void;
      server.use(
        http.get(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
          () => HttpResponse.json([]),
        ),
        http.post(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
          () =>
            new Promise<Response>(resolve => {
              resolveCreate = resolve;
            }),
        ),
      );
      await renderHost();
      await userEvent.click(await screen.findByText('Log a cook'));
      const formTitle = await screen.findByText('How did it go?');
      const form = within(formTitle.parentElement as HTMLElement);
      await userEvent.click(
        form.getByRole('radio', {name: 'Rate 5 out of 5 stars'}),
      );
      await userEvent.click(form.getByText('Save'));
      // The save is in flight: Skip is guarded and the form stays.
      await userEvent.click(form.getByText('Skip'));
      expect(screen.getByText('How did it go?')).toBeInTheDocument();
      resolveCreate(
        HttpResponse.json(makeCookLog(), {status: 201}),
      );
      await waitFor(() => {
        expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
      });
    });

    test('a pending restore cannot be dismissed', async () => {
      let resolveActivate!: (response: Response) => void;
      let activateFired = false;
      server.use(
        http.post(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/activate',
          () => {
            activateFired = true;
            return new Promise<Response>(resolve => {
              resolveActivate = resolve;
            });
          },
        ),
      );
      await renderHost({}, [
        makeRecipeVersionSummary(),
        makeRecipeVersionSummary({
          id: 'v2',
          versionNumber: 2,
          derivedRole: 'candidate',
        }),
      ]);
      await userEvent.click(
        await screen.findByRole('button', {name: 'Restore version 2'}),
      );
      await userEvent.click(
        await screen.findByRole('button', {name: 'Restore'}),
      );
      await waitFor(() => {
        expect(activateFired).toBe(true);
      });
      await userEvent.keyboard('{Escape}');
      // The dialog stays up while the restore is in flight.
      expect(screen.getByText('Restore this version?')).toBeInTheDocument();
      resolveActivate(HttpResponse.json(makeRecipeDetail()));
      // The restore's invalidation suspends the host's layers, which
      // settle in sequence before the action message renders — the
      // wake can exceed the default 1s budget, as in the suspense
      // tests above, so assert with a 5s waitFor budget.
      await waitFor(
        () => {
          expect(screen.getByText('Version restored')).toBeInTheDocument();
        },
        {timeout: 5000},
      );
    });

    test('a pending cook-log delete cannot be dismissed', async () => {
      let resolveDelete!: (response: Response) => void;
      let deleteFired = false;
      server.use(
        http.delete(
          'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks/:cookLogId',
          () => {
            deleteFired = true;
            return new Promise<Response>(resolve => {
              resolveDelete = resolve;
            });
          },
        ),
      );
      await renderHost();
      await userEvent.click(
        await screen.findByRole('button', {name: /Delete cook log 1 from/}),
      );
      await userEvent.click(await screen.findByText('Confirm delete'));
      await waitFor(() => {
        expect(deleteFired).toBe(true);
      });
      await userEvent.keyboard('{Escape}');
      expect(
        screen.getByText('Delete cook log entry'),
      ).toBeInTheDocument();
      resolveDelete(new HttpResponse(null, {status: 204}));
      await waitFor(() => {
        expect(
          screen.queryByText('Delete cook log entry'),
        ).not.toBeInTheDocument();
      });
    });

    test('dismisses the nutrition notice with Escape', async () => {
      server.use(
        http.get(
          'http://localhost:8080/api/recipes/:id/ai/nutrition',
          ({request}) =>
            new URL(request.url).searchParams.get('refresh') === 'true'
              ? HttpResponse.json(
                  {error: 'Failed to estimate nutrition'},
                  {status: 502},
                )
              : HttpResponse.json(null),
        ),
      );
      await renderHost();
      expect(
        await screen.findByText('Nutrition is not available yet.'),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByText('Estimate nutrition'));
      expect(
        await screen.findByText('Could not refresh nutrition'),
      ).toBeInTheDocument();
      await userEvent.keyboard('{Escape}');
      await waitFor(() => {
        expect(
          screen.queryByText('Could not refresh nutrition'),
        ).not.toBeInTheDocument();
      });
    });
  });
});

describe('RecipeDetailHost layer error fallbacks (#1229 coverage)', () => {
  test('renders the page with an empty cook history when the cook-logs read fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
        () => HttpResponse.json({error: 'Server exploded'}, {status: 500}),
      ),
    );
    await renderHost();
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    expect(
      await screen.findByText(/No cooks logged yet/),
    ).toBeInTheDocument();
  });

  test('renders the nutrition section unavailable when the nutrition read fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get('http://localhost:8080/api/recipes/:id/ai/nutrition', () =>
        HttpResponse.json({error: 'Server exploded'}, {status: 500}),
      ),
    );
    await renderHost();
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    expect(
      await screen.findByText('Nutrition is not available yet.'),
    ).toBeInTheDocument();
  });

  test('renders the page with an empty substitutions section when the lookup fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get(
        'http://localhost:8080/api/recipes/:id/ai/substitutions',
        () => HttpResponse.json({error: 'Server exploded'}, {status: 500}),
      ),
    );
    await renderHost();
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    await userEvent.click(screen.getByText(/2 cups Flour/));
    // The failed lookup settles the section empty: the page stays up
    // and no suggestions render.
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.queryByText('Soy sauce, Miso')).not.toBeInTheDocument();
    expect(screen.queryByText(/Substitutions/)).not.toBeInTheDocument();
  });
});
