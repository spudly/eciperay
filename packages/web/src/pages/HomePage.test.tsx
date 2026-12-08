import {recordRecipeView} from '@eciperay/client';
import {act, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {vi} from 'vitest';

import {recipeViewHistoryStorage} from '../lib/recipeViewHistoryStorage.js';
import {makeCookLog, makeRecipeDetail} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {makeQueryClient, renderWithProviders} from '../test/testUtils.js';

import {HomePage} from './HomePage.js';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async importOriginal => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {...actual, useNavigate: () => mockNavigate};
});

describe('HomePage', () => {
  beforeEach(async () => {
    localStorage.clear();
    mockNavigate.mockReset();
  });

  test('renders welcome, actions, and recently viewed section', async () => {
    await renderWithProviders(<HomePage />);
    expect(screen.getByText('Welcome to Eciperay')).toBeInTheDocument();
    expect(screen.getByText('Browse Recipes')).toBeInTheDocument();
    expect(screen.getByText('Shared with me')).toBeInTheDocument();
    expect(screen.getByText('Recently viewed')).toBeInTheDocument();
    expect(
      screen.getByText('Nothing here yet — recipes you peek at will line up here for next time.'),
    ).toBeInTheDocument();
  });

  test('renders the title from the en-XA Lingui catalog (#465)', async () => {
    await renderWithProviders(<HomePage />, {locale: 'en-XA'});
    expect(screen.getByText('Welcome to Eciperay~')).toBeInTheDocument();
  });

  test('shows recently viewed recipes from local history', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<HomePage />);
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
  });

  test('logs a cook from a recently viewed recipe card', async () => {
    let submittedBody: unknown;
    server.use(
      http.post(
        'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
        async ({request}) => {
          submittedBody = await request.json();
          return HttpResponse.json(makeCookLog(), {status: 201});
        },
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<HomePage />);
    await screen.findByText('Test Recipe');
    // The DS shared row's log-cook control is its stars (#532): an
    // unrated recipe gets the icon-only button carrying this label.
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    // The star rating IS clicked here: since #722 the DS HomePage
    // renders the form itself from the host's `cookLogForm` data prop,
    // and its stars are the DS RatingForm's radios.
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.type(
      screen.getByPlaceholderText('Notes from this cook — what worked, what to change next time (optional)'),
      'Great',
    );
    await userEvent.click(screen.getByText('Save'));
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
    // The create mutation must carry the typed notes and the clicked
    // rating — a regression that drops either must fail here, not
    // just one that leaves the form open.
    expect(submittedBody).toEqual({authorStarRating: 4, notes: 'Great'});
  });

  test('renders a recently viewed recipe with the total time in its subtitle when it has no cook time (#899)', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () =>
        HttpResponse.json({
          ...makeRecipeDetail({cookTimeMin: null, totalTimeMin: 45}),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        }),
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<HomePage />);
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    expect(screen.getByText(/45 min/)).toBeInTheDocument();
  });

  test('renders a recently viewed recipe with no cook time in its subtitle', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () =>
        HttpResponse.json({
          // #899: the subtitle falls back to totalTimeMin when
          // cookTimeMin is null, so both must be null to omit the
          // time segment.
          ...makeRecipeDetail({cookTimeMin: null, totalTimeMin: null}),
          communityRating: null,
          viewerRating: null,
          viewerRatingIsStale: false,
        }),
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<HomePage />);
    expect(await screen.findByText('Test Recipe')).toBeInTheDocument();
    // The subtitle's time segment is simply absent — the servings
    // segment remains and no "min" text renders anywhere on the row.
    expect(screen.getByText(/4 servings/)).toBeInTheDocument();
    expect(screen.queryByText(/min/)).not.toBeInTheDocument();
  });

  test('skip closes the cook log form, but not while a save is pending', async () => {
    let releaseSave: (() => void) | undefined;
    const saveGate = new Promise<void>(resolve => {
      releaseSave = resolve;
    });
    server.use(
      http.post(
        'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
        async () => {
          await saveGate;
          return HttpResponse.json(makeCookLog(), {status: 201});
        },
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<HomePage />);
    await screen.findByText('Test Recipe');
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.click(screen.getByText('Save'));
    // The RatingForm's secondary action stays live while the save is
    // pending, but the host must not close the form out from under the
    // in-flight save.
    await userEvent.click(screen.getByText('Skip'));
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
    releaseSave?.();
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
    // Reopened with nothing pending, Skip closes the form at once.
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Skip'));
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
  });

  test('a save completing after its form was replaced does not close the replacement', async () => {
    let releaseSave: (() => void) | undefined;
    const saveGate = new Promise<void>(resolve => {
      releaseSave = resolve;
    });
    server.use(
      http.post(
        'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
        async () => {
          await saveGate;
          return HttpResponse.json(makeCookLog(), {status: 201});
        },
      ),
    );
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-2');
    await renderWithProviders(<HomePage />);
    await screen.findAllByText('Test Recipe');
    const logButtons = () =>
      screen.getAllByRole('button', {name: 'Log a cook of Test Recipe'});
    expect(logButtons()).toHaveLength(2);
    await userEvent.click(logButtons()[0]!);
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.click(screen.getByText('Save'));
    // While the first form's save is in flight, opening the other
    // row's form replaces it (a new form session). The open row's own
    // log-cook control is replaced by its form, so the remaining log
    // button is the other row's.
    await userEvent.click(logButtons()[0]!);
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
    releaseSave?.();
    // Give the save's onSuccess (and its invalidation refetch) time to
    // settle: the replacement form must still be open afterwards.
    await act(async () => {
      await new Promise(resolve => {
        setTimeout(resolve, 100);
      });
    });
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
  });

  test('closes the cook log form when its recipe leaves the recently viewed list', async () => {
    const queryClient = makeQueryClient();
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<HomePage />, {queryClient});
    await screen.findByText('Test Recipe');
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    expect(await screen.findByText('How did it go?')).toBeInTheDocument();
    // The recipe is gone on the next fetch (deleted elsewhere): the
    // recently-viewed query prunes it and returns an empty list.
    server.use(
      http.get('http://localhost:8080/api/recipes/:id', () =>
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
      screen.getByText(
        'Nothing here yet — recipes you peek at will line up here for next time.',
      ),
    ).toBeInTheDocument();
  });

  test.each([
    ['an Error', new Error('quota exceeded')],
    ['a non-Error', 'quota exploded'],
  ])(
    'logs a history prune failure (%s) and still renders the empty state',
    async (_label, failure) => {
      server.use(
        http.get('http://localhost:8080/api/recipes/:id', () =>
          HttpResponse.json({error: 'Recipe not found'}, {status: 404}),
        ),
      );
      await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- the case value is deliberately an Error or a non-Error to pin both logger branches
        throw failure;
      });
      await renderWithProviders(<HomePage />);
      expect(
        await screen.findByText(
          'Nothing here yet — recipes you peek at will line up here for next time.',
        ),
      ).toBeInTheDocument();
      vi.restoreAllMocks();
    },
  );

  test('offers no delete control on recently viewed rows (#532)', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<HomePage />);
    await screen.findByText('Test Recipe');
    // Delete lives on the recipe details page only (Stephen,
    // 2026-10-24): the shared DS row renders no delete control.
    expect(screen.queryByText('Delete')).not.toBeInTheDocument();
  });

  test('navigates from home actions and recently viewed recipes', async () => {
    await recordRecipeView(recipeViewHistoryStorage, 'recipe-uuid-1');
    await renderWithProviders(<HomePage />);
    // The three page actions are real links since the @spudly/ui 1.15
    // navigation rework (design-system#248): assert their destinations
    // rather than a navigate() call.
    // Shared-with-me lives on the unified Recipes browse (#409): the
    // home action keeps its label and lands on /recipes.
    expect(screen.getByRole('link', {name: 'Shared with me'})).toHaveAttribute(
      'href',
      '/recipes',
    );
    expect(screen.getByRole('link', {name: 'Browse Recipes'})).toHaveAttribute(
      'href',
      '/recipes',
    );
    expect(screen.getByRole('link', {name: 'Add Recipe'})).toHaveAttribute(
      'href',
      '/add',
    );
    // Recently-viewed rows are real links to the recipe (#532, the
    // shared DS row), not host navigate() buttons.
    // Both of the row's targets (thumbnail and text block) render
    // as links carrying the recipe href.
    const rowLinks = screen.getAllByRole('link', {name: /Test Recipe/i});
    expect(rowLinks.length).toBeGreaterThan(0);
    for (const link of rowLinks) {
      expect(link).toHaveAttribute(
        'href',
        '/recipes/recipe-uuid-1/test-recipe',
      );
    }
  });
});
