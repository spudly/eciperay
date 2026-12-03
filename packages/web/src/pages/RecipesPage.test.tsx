import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {StrictMode} from 'react';

import {Route, Routes, useNavigate} from 'react-router-dom';

import {RECIPE_LIST_PAGE_SIZE} from '@eciperay/client';
import type {PublicRecipeDiscoveryItem} from '@eciperay/types';

import {makeCookLog, makeRecipeDetail} from '../test/fixtures/recipe.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {RecipesPage} from './RecipesPage.js';

// The DS page paginates through a web scroll sentinel: with no
// IntersectionObserver in jsdom it falls back to a window-scroll
// check (near the document bottom, after a real scroll). A scrolled
// window (scrollY > 0) at the bottom fires every section's
// end-reached handler, which is how the host's onLoadMore runs here.
const scrollWindowToEnd = async () => {
  await act(async () => {
    Object.defineProperty(window, 'scrollY', {
      value: 100,
      configurable: true,
    });
    window.dispatchEvent(new Event('scroll'));
  });
};

const resetWindowScroll = () => {
  Object.defineProperty(window, 'scrollY', {
    value: 0,
    configurable: true,
  });
};

const makeOwnPage = (prefix: string, count: number) =>
  Array.from({length: count}, (_, index) =>
    makeRecipeDetail({
      id: `${prefix}-${index}`,
      title: `${prefix} ${index}`,
      slug: `${prefix}-${index}`,
    }),
  );

// The host renders the design system's RecipesPage (B7 cluster 5);
// these tests drive that page's real DOM: rows are links named for
// the recipe (the text block's name carries the subtitle), the
// log-cook control is the row's rating stars (or a single star
// button when unrated), and the filters sit behind the page's
// "Add a filter" chooser until added.
describe('RecipesPage', () => {
  test('shows recipe thumbnails when imageUrl is present', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes', () =>
        HttpResponse.json([
          {
            id: '3',
            title: 'Cake',
            servings: 8,
            cookTimeMin: 45,
            userId: 'u',
            description: null,
            prepTimeMin: null,
            imageUrl: 'https://cdn.example/cake.jpg',
            versionId: 'version-1',
            versionNumber: 1,
            createdVia: 'manual',
            sourceUrl: null,
            createdAt: '',
            updatedAt: '',
            ingredients: [],
            instructions: [],
            tags: [],
          },
        ]),
      ),
    );
    const {container} = await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(
        container.querySelector('img[src="https://cdn.example/cake.jpg"]'),
      ).not.toBeNull();
    });
  });

  test('lists recipes without cook time', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes', () =>
        HttpResponse.json([
          {
            id: '2',
            title: 'Salad',
            servings: 2,
            cookTimeMin: null,
            userId: 'u',
            description: null,
            prepTimeMin: null,
            imageUrl: null,
            versionId: 'version-1',
            versionNumber: 1,
            createdVia: 'manual',
            sourceUrl: null,
            createdAt: '',
            updatedAt: '',
            ingredients: [],
            instructions: [],
            tags: [],
          },
        ]),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Salad')).toBeInTheDocument();
    });
    expect(screen.getByText(/2 servings/)).toBeInTheDocument();
  });

  test('lists recipes and searches', async () => {
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'Nonexistent',
    );
    await waitFor(() => {
      expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    });
  });

  test('discovery section shows the empty-feed title when the public feed is empty and no search was entered (#616)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([]),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(
        screen.getByText(
          'No public recipes yet — new dishes show up here as cooks share them.',
        ),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText('No public recipes match your search.'),
    ).not.toBeInTheDocument();
  });

  // Pagination is the DS page's end-reached signal now (its FlatList
  // fires onLoadMore when scrolled to the end); jsdom has no layout,
  // so the signal cannot be driven here — the browser-level flow is
  // covered by the Playwright e2e pagination case. What this host
  // owns, and what is pinned here, is that the first page renders
  // and no further page is fetched until that signal arrives.
  test('renders the first page without fetching the next one unprompted', async () => {
    const firstPage = Array.from({length: 20}, (_, index) => ({
      id: `recipe-${index}`,
      title: `Recipe ${index}`,
      servings: 4,
      cookTimeMin: null,
      userId: 'u',
      description: null,
      prepTimeMin: null,
      imageUrl: null,
      versionId: 'version-1',
      versionNumber: 1,
      createdVia: 'manual' as const,
      sourceUrl: null,
      createdAt: '',
      updatedAt: '',
      ingredients: [],
      instructions: [],
      tags: [],
    }));
    let callCount = 0;
    server.use(
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        const offset = Number(
          new URL(request.url).searchParams.get('offset') ?? 0,
        );
        callCount += 1;
        if (offset === 0) {
          return HttpResponse.json(firstPage);
        }
        return HttpResponse.json([]);
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Recipe 0')).toBeInTheDocument();
    });
    // Let any unprompted fetch settle out, then check none happened.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 1000));
    });
    expect(callCount).toBe(1);
  });

  // Deleting a recipe is a recipe-detail action in the DS page's
  // contract (the app adopted the same in @spudly/ui 1.8.0): the
  // list rows offer no Delete. Delete itself — including the
  // never-silent failure handling (#263) — is covered on the detail
  // page's tests.
  test('rows offer no delete control', async () => {
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.queryByText('Delete')).not.toBeInTheDocument();
    expect(screen.queryByText('Confirm delete')).not.toBeInTheDocument();
  });

  test('links each row to its recipe detail', async () => {
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // The row is a real link whose href is the detail route (#248):
    // the host builds it when it maps the item, and the page renders
    // the link itself — there is no row press to forward.
    expect(screen.getByRole('link', {name: /^Test Recipe, /})).toHaveAttribute(
      'href',
      '/recipes/recipe-uuid-1/test-recipe',
    );
  });

  test('logs a cook from the row without opening the recipe', async () => {
    // Capture the create request: DS 14 renders the form from the
    // cookLogForm data prop (the DS RatingForm); the host maps its
    // {rating, notes} values to a CookLogInput — a regression in the
    // posted body must fail here, not just the close.
    let postedBody: unknown;
    server.use(
      http.post(
        'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
        async ({request}) => {
          postedBody = await request.json();
          return HttpResponse.json(
            {...makeCookLog(), ...(postedBody as object)},
            {status: 201},
          );
        },
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    // The inline form opens in the row, in place of the log-cook
    // control (the page hides the control while the row's accessory
    // renders content).
    await waitFor(() => {
      expect(screen.getByText('How did it go?')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.type(
      screen.getByPlaceholderText(
        'Notes from this cook — what worked, what to change next time (optional)',
      ),
      'Weeknight favorite',
    );
    await userEvent.click(screen.getByRole('button', {name: 'Save'}));
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
    expect(postedBody).toEqual({
      authorStarRating: 4,
      notes: 'Weeknight favorite',
    });
  });


  // The retired list view rendered the screen's heading itself; the
  // DS page renders none, so the host restores it — heading
  // navigation must be able to identify the screen.
  test('renders the Recipes page heading', async () => {
    await renderWithProviders(<RecipesPage />);
    expect(screen.getByRole('heading', {name: 'Recipes'})).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
  });

  // The web app renders under StrictMode (src/main.tsx), whose
  // development effect replay — setup, cleanup, setup on one mount —
  // must not reconcile an opened cook-log form away: the form's
  // unmount cleanup defers its close a tick and the replayed setup
  // cancels it. Without the cancellation the form closes itself as
  // soon as it opens.
  test('an opened cook-log form survives StrictMode effect replay', async () => {
    await renderWithProviders(
      <StrictMode>
        <RecipesPage />
      </StrictMode>,
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    await waitFor(() => {
      expect(screen.getByText('How did it go?')).toBeInTheDocument();
    });
    // Let the deferred reconcile tick elapse; a close scheduled by
    // the replay's cleanup and not cancelled would have fired by now.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
  });

  // A row that leaves the list unmounts its open form; the form's
  // deferred cleanup reconciles the lifted open set, so when the
  // recipe returns it comes back closed (the pre-adoption cards got
  // this for free when the card unmounted).
  test('a row that leaves and returns comes back with its form closed', async () => {
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    await waitFor(() => {
      expect(screen.getByText('How did it go?')).toBeInTheDocument();
    });
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'Nonexistent',
    );
    await waitFor(() => {
      expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    });
    await userEvent.clear(screen.getByPlaceholderText('Search recipes…'));
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    ).toBeInTheDocument();
  });

  // A save that completes after its form was replaced must not
  // close the replacement: the first form's success close is guarded
  // by its own mounted lifetime, while invalidation still runs. Here
  // the first form's row leaves and returns while its save is in
  // flight, a fresh form opens, and only then does the first save
  // resolve.
  test('a save completing after its form was replaced does not close the replacement', async () => {
    let resolveCreate: (() => void) | undefined;
    const createGate = new Promise<void>(resolve => {
      resolveCreate = () => {
        resolve();
      };
    });
    server.use(
      http.post(
        'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
        async () => {
          await createGate;
          return HttpResponse.json({...makeCookLog()}, {status: 201});
        },
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    await waitFor(() => {
      expect(screen.getByText('How did it go?')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.click(screen.getByRole('button', {name: 'Save'}));
    // The row leaves (its pending form unmounts with it) and returns.
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'Nonexistent',
    );
    await waitFor(() => {
      expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    });
    await userEvent.clear(screen.getByPlaceholderText('Search recipes…'));
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // The replacement form opens.
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    await waitFor(() => {
      expect(screen.getByText('How did it go?')).toBeInTheDocument();
    });
    // The first save now completes; its guarded close must not
    // reach the replacement form.
    await act(async () => {
      resolveCreate?.();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
  });

  // While a save is in flight, Skip is inert (the host guards the
  // form's skip callback with the mutation's pending state): closing
  // then would orphan the request and let a reopened form save a
  // duplicate. The save's own success path closes the form when it
  // lands.
  test('skip does not close the form while its save is pending', async () => {
    let resolveCreate: (() => void) | undefined;
    const createGate = new Promise<void>(resolve => {
      resolveCreate = () => {
        resolve();
      };
    });
    server.use(
      http.post(
        'http://localhost:8080/api/recipes/:id/versions/:versionId/cooks',
        async () => {
          await createGate;
          return HttpResponse.json({...makeCookLog()}, {status: 201});
        },
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    await waitFor(() => {
      expect(screen.getByText('How did it go?')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.click(screen.getByRole('button', {name: 'Save'}));
    // Let the save get fully in flight (the create handler is
    // gated on the promise above), then try to skip out of it.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    await userEvent.click(screen.getByRole('button', {name: 'Skip'}));
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
    // When the save lands, its success path closes the form.
    await act(async () => {
      resolveCreate?.();
    });
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
  });

  // The unified browse (#409): one page carries the user's own
  // recipes, the recipes shared with them (badged, in the own
  // section), and the public discovery catalog (its own section).
  test('unifies own, shared and discovery recipes on one page', async () => {
    const {container} = await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // Shared-with-me row: badged in the own section, linking to the
    // shared recipe's public permalink.
    await waitFor(() => {
      expect(
        container.querySelector(
          'a[href="/recipe/shared-recipe-1/shared-pasta"]',
        ),
      ).not.toBeNull();
    });
    expect(screen.getByText('Shared')).toBeInTheDocument();
    // Discovery row: the public catalog item, linking to its public
    // permalink under its own id.
    await waitFor(() => {
      expect(
        container.querySelector(
          'a[href="/recipe/public-recipe-1/shared-pasta"]',
        ),
      ).not.toBeNull();
    });
    expect(screen.getByText('Your recipes')).toBeInTheDocument();
    expect(screen.getByText('Discover')).toBeInTheDocument();
  });

  test('badges a family-shared row as Family, not Shared (#617)', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/shared-with-me', () =>
        HttpResponse.json([
          makeRecipeDetail({
            id: 'family-recipe-1',
            userId: 'other-user',
            title: 'Family Pasta',
            slug: 'family-pasta',
            visibility: 'private',
            sharedVia: 'family',
          }),
        ]),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Family Pasta')).toBeInTheDocument();
    });
    expect(screen.getByText('Family')).toBeInTheDocument();
    expect(screen.queryByText('Shared')).not.toBeInTheDocument();
  });

  test('renders own title and author byline from the en-XA Lingui catalog (#465)', async () => {
    await renderWithProviders(<RecipesPage />, {locale: 'en-XA'});
    await waitFor(() => {
      expect(screen.getByText('Your recipes~')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText(/By Chef Alex · ~/)).toBeInTheDocument();
    });
  });

  test('omits the byline on discovery rows whose author has no display name (#498)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([
          {
            id: 'public-recipe-1',
            slug: 'shared-pasta',
            title: 'Shared Pasta',
            description: 'A public recipe',
            servings: 4,
            prepTimeMin: 10,
            cookTimeMin: 25,
            imageUrl: null,
            visibility: 'public',
            authorDisplayName: null,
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
        ]),
      ),
    );
    const {container} = await renderWithProviders(<RecipesPage />);
    // Wait for the discovery recipe itself to render — the 'Discover'
    // section label alone can appear before its rows load, which would
    // let the negative byline assertions pass vacuously.
    await waitFor(() => {
      expect(
        container.querySelector(
          'a[href="/recipe/public-recipe-1/shared-pasta"]',
        ),
      ).not.toBeNull();
    });
    const discoveryLink = container.querySelector(
      'a[href="/recipe/public-recipe-1/shared-pasta"]',
    );
    // No byline at all when the author has no display name: reject any
    // "By …" subtitle (and the old "Anonymous" fallback), not just one
    // specific name.
    expect(discoveryLink?.textContent).not.toMatch(/By\s/);
    expect(discoveryLink?.textContent).not.toMatch(/Anonymous/);
    expect(screen.queryByText(/Anonymous/)).not.toBeInTheDocument();
  });

  test('shared rows offer no log-cook form', async () => {
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Shared')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Shared Pasta'}),
    );
    // Cook logs are owner-only: the press is ignored for shared rows
    // and no cook-log form opens.
    expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
  });

  test('seeds the search from the header search q param', async () => {
    await renderWithProviders(<RecipesPage />, {route: '/recipes?q=Test'});
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Test',
      );
    });
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
  });

  test('seeds filters from location state saved by an earlier visit (#468)', async () => {
    await renderWithProviders(<RecipesPage />, {
      routerProps: {
        initialEntries: [
          {pathname: '/recipes', state: {recipeListFilters: {search: 'Test'}}},
        ],
      },
    });
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Test',
      );
    });
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
  });

  test('restores filters on Back and keeps filter edits out of the history stack (#468)', async () => {
    const BackButton = () => {
      const navigate = useNavigate();
      return (
        <>
          <button
            type="button"
            onClick={() => {
              void navigate(-1);
            }}
          >
            Go back
          </button>
          <button
            type="button"
            onClick={() => {
              void navigate('/recipes/recipe-uuid-1');
            }}
          >
            Open recipe
          </button>
        </>
      );
    };
    await renderWithProviders(
      <>
        <BackButton />
        <Routes>
          <Route
            path="/other"
            element={<p>Other page</p>}
          />
          <Route
            path="/recipes"
            element={<RecipesPage />}
          />
          <Route
            path="/recipes/:id"
            element={<p>Recipe detail</p>}
          />
        </Routes>
      </>,
      {routerProps: {initialEntries: ['/other', '/recipes'], initialIndex: 1}},
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // Several keystrokes of filter edits: each is written to the
    // current entry's location state with replace, never a push.
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'Test',
    );
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Test',
      );
    });
    // Let the debounced sync write settle, so the current entry's
    // location state holds the typed filters before leaving. The
    // wait is act-wrapped: the debounced write lands during it.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
    });
    // Leave for a recipe (a push, as the row link performs), then go
    // Back: the browse remounts seeded from the entry's saved state.
    await userEvent.click(screen.getByRole('button', {name: 'Open recipe'}));
    await waitFor(() => {
      expect(screen.getByText('Recipe detail')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Test',
      );
    });
    // One more Back leaves the browse entirely — the filter edits
    // added no history entries of their own.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByText('Other page')).toBeInTheDocument();
    });
  });

  test('Back from a header-search entry restores the earlier entry filters (#468)', async () => {
    const NavButtons = () => {
      const navigate = useNavigate();
      return (
        <>
          <button
            type="button"
            onClick={() => {
              void navigate(-1);
            }}
          >
            Go back
          </button>
          <button
            type="button"
            onClick={() => {
              void navigate('/recipes?q=Other');
            }}
          >
            Header search
          </button>
        </>
      );
    };
    await renderWithProviders(
      <>
        <NavButtons />
        <Routes>
          <Route
            path="/recipes"
            element={<RecipesPage />}
          />
        </Routes>
      </>,
      {routerProps: {initialEntries: ['/recipes']}},
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'Test',
    );
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Test',
      );
    });
    // Let the debounced sync write settle into this entry's state.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
    });
    // A header search PUSHES a second /recipes entry; React Router
    // does not remount the page, and the new entry seeds from `q`.
    await userEvent.click(screen.getByRole('button', {name: 'Header search'}));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Other',
      );
    });
    // Back (POP) to the first entry — still no remount: the page must
    // re-apply that entry's saved filters, not keep the stale 'Other'.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Test',
      );
    });
  });

  test('a fresh Recipes menu arrival resets all filters (#468)', async () => {
    const perfected = makeRecipeDetail({
      id: 'perfected-id',
      title: 'Perfected Soup',
    });
    const idea = makeRecipeDetail({
      id: 'idea-id',
      title: 'Idea Soup',
    });
    server.use(
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        const ingredient = new URL(request.url).searchParams.get('ingredient');
        const items = [perfected, idea];
        if (ingredient) {
          return HttpResponse.json([perfected]);
        }
        return HttpResponse.json(items);
      }),
    );
    const MenuButton = () => {
      const navigate = useNavigate();
      return (
        <button
          type="button"
          onClick={() => {
            void navigate('/recipes');
          }}
        >
          Recipes menu
        </button>
      );
    };
    const user = userEvent.setup();
    await renderWithProviders(
      <>
        <MenuButton />
        <Routes>
          <Route
            path="/recipes"
            element={<RecipesPage />}
          />
        </Routes>
      </>,
      {routerProps: {initialEntries: ['/recipes']}},
    );
    await waitFor(() => {
      expect(screen.getByText('Perfected Soup')).toBeInTheDocument();
      expect(screen.getByText('Idea Soup')).toBeInTheDocument();
    });
    await user.type(screen.getByPlaceholderText('Search recipes…'), 'Soup');
    await user.click(screen.getByRole('button', {name: 'Add a filter'}));
    await user.click(
      screen.getByRole('button', {name: 'Add Ingredient filter'}),
    );
    await user.type(
      await screen.findByRole('textbox', {name: /ingredient/i}),
      'truffle',
    );
    await waitFor(() => {
      expect(screen.getByText('Perfected Soup')).toBeInTheDocument();
      expect(screen.queryByText('Idea Soup')).not.toBeInTheDocument();
    });
    // A fresh menu arrival PUSHES a stateless /recipes entry and
    // does not remount the page: every filter — not just the search —
    // returns to defaults, so the full list comes back.
    await user.click(screen.getByRole('button', {name: 'Recipes menu'}));
    await waitFor(() => {
      expect(screen.getByText('Perfected Soup')).toBeInTheDocument();
      expect(screen.getByText('Idea Soup')).toBeInTheDocument();
    });
    expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue('');
  });

  test('a filter edit after a Back restore still syncs and restores (#468)', async () => {
    const NavButtons = () => {
      const navigate = useNavigate();
      return (
        <>
          <button
            type="button"
            onClick={() => {
              void navigate(-1);
            }}
          >
            Go back
          </button>
          <button
            type="button"
            onClick={() => {
              void navigate('/recipes?q=Other');
            }}
          >
            Header search
          </button>
          <button
            type="button"
            onClick={() => {
              void navigate('/recipes/recipe-uuid-1');
            }}
          >
            Open recipe
          </button>
        </>
      );
    };
    await renderWithProviders(
      <>
        <NavButtons />
        <Routes>
          <Route
            path="/recipes"
            element={<RecipesPage />}
          />
          <Route
            path="/recipes/:id"
            element={<p>Recipe detail</p>}
          />
        </Routes>
      </>,
      {routerProps: {initialEntries: ['/recipes']}},
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'Test',
    );
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
    });
    await userEvent.click(screen.getByRole('button', {name: 'Header search'}));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Other',
      );
    });
    // Back: the POP restore re-applies 'Test'.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Test',
      );
    });
    // Edit AFTER the restore: the edit must sync to this entry like
    // any other (a stale pending-restore marker must not block it).
    await userEvent.clear(screen.getByPlaceholderText('Search recipes…'));
    await userEvent.type(screen.getByPlaceholderText('Search recipes…'), 'New');
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
    });
    await userEvent.click(screen.getByRole('button', {name: 'Open recipe'}));
    await waitFor(() => {
      expect(screen.getByText('Recipe detail')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue('New');
    });
  });

  test('a header search submitted before the debounce settles keeps the edits on Back (#468)', async () => {
    const HeaderForm = () => {
      const navigate = useNavigate();
      return (
        <>
          <form
            onSubmit={event => {
              event.preventDefault();
              void navigate('/recipes?q=Other');
            }}
          >
            <button type="submit">Submit header search</button>
          </form>
          <button
            type="button"
            onClick={() => {
              void navigate(-1);
            }}
          >
            Go back
          </button>
        </>
      );
    };
    await renderWithProviders(
      <>
        <HeaderForm />
        <Routes>
          <Route
            path="/recipes"
            element={<RecipesPage />}
          />
        </Routes>
      </>,
      {routerProps: {initialEntries: ['/recipes']}},
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // Type and IMMEDIATELY submit the header search — no debounce
    // settle: the submit flush must record 'Test' on this entry.
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'Test',
    );
    await userEvent.click(
      screen.getByRole('button', {name: 'Submit header search'}),
    );
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Other',
      );
    });
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Test',
      );
    });
  });

  test('clearing the header search clears the page filter', async () => {
    const ClearHeaderSearch = () => {
      const navigate = useNavigate();
      return (
        <button
          type="button"
          onClick={() => {
            void navigate('/recipes');
          }}
        >
          Clear header search
        </button>
      );
    };
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes"
          element={
            <>
              <ClearHeaderSearch />
              <RecipesPage />
            </>
          }
        />
      </Routes>,
      {route: '/recipes?q=Shared'},
    );
    // Seeded from the header search: the filter holds the term and
    // the unfiltered own recipe is filtered out.
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue(
        'Shared',
      );
    });
    expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
    // The header search clearing navigates to bare /recipes; the
    // page filter follows the URL and clears with it.
    await userEvent.click(
      screen.getByRole('button', {name: 'Clear header search'}),
    );
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Search recipes…')).toHaveValue('');
    });
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
  });

  test('scrolling to the end loads next pages and retries failed ones from the error row', async () => {
    let ownNextCalls = 0;
    let sharedNextCalls = 0;
    server.use(
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        const offset = Number(
          new URL(request.url).searchParams.get('offset') ?? 0,
        );
        if (offset === 0) {
          return HttpResponse.json(makeOwnPage('Own', 20));
        }
        ownNextCalls += 1;
        return HttpResponse.json({error: 'boom'}, {status: 500});
      }),
      http.get('http://localhost:8080/api/recipes/shared-with-me', ({request}) => {
        const offset = Number(
          new URL(request.url).searchParams.get('offset') ?? 0,
        );
        if (offset === 0) {
          return HttpResponse.json(makeOwnPage('SharedNext', 20));
        }
        sharedNextCalls += 1;
        return HttpResponse.json({error: 'boom'}, {status: 500});
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Own 0')).toBeInTheDocument();
    });
    await scrollWindowToEnd();
    // Both own-section continuations fail and latch the section's
    // load-more error row (the discovery query has no next page
    // here, so its continuation is skipped).
    await waitFor(() => {
      expect(
        screen.getByText("Couldn't load more recipes."),
      ).toBeInTheDocument();
    });
    expect(ownNextCalls).toBeGreaterThanOrEqual(1);
    expect(sharedNextCalls).toBeGreaterThanOrEqual(1);
    // The error row's retry re-runs fetchNextPage on both failed
    // own-section queries (each fails again and stays latched).
    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
    await waitFor(() => {
      expect(ownNextCalls).toBeGreaterThanOrEqual(2);
      expect(sharedNextCalls).toBeGreaterThanOrEqual(2);
    });
    resetWindowScroll();
  });

  test('shows the own-section load error when the own queries fail before any rows load', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes', () =>
        HttpResponse.json({error: 'boom'}, {status: 500}),
      ),
      http.get('http://localhost:8080/api/recipes/shared-with-me', () =>
        HttpResponse.json([]),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(
        screen.getByText("Couldn't load your recipes."),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText("Couldn't load more recipes."),
    ).not.toBeInTheDocument();
  });

  test('retries a failed own first page when shared rows already loaded', async () => {
    let ownCalls = 0;
    server.use(
      http.get('http://localhost:8080/api/recipes', () => {
        ownCalls += 1;
        return HttpResponse.json({error: 'boom'}, {status: 500});
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getAllByText('Shared Pasta').length).toBeGreaterThan(0);
    });
    await waitFor(() => {
      expect(
        screen.getByText("Couldn't load more recipes."),
      ).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Try again'}));
    await waitFor(() => {
      expect(ownCalls).toBeGreaterThanOrEqual(2);
    });
  });

  test('retries a failed shared first page when own rows already loaded', async () => {
    let sharedCalls = 0;
    server.use(
      http.get('http://localhost:8080/api/recipes/shared-with-me', () => {
        sharedCalls += 1;
        return HttpResponse.json({error: 'boom'}, {status: 500});
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(
        screen.getByText("Couldn't load more recipes."),
      ).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Try again'}));
    await waitFor(() => {
      expect(sharedCalls).toBeGreaterThanOrEqual(2);
    });
  });

  test('scrolling with no next pages fetches nothing more', async () => {
    let ownCalls = 0;
    let sharedCalls = 0;
    let discoveryCalls = 0;
    server.use(
      http.get('http://localhost:8080/api/recipes', () => {
        ownCalls += 1;
        return HttpResponse.json(makeOwnPage('Solo Own', 1));
      }),
      http.get('http://localhost:8080/api/recipes/shared-with-me', () => {
        sharedCalls += 1;
        return HttpResponse.json(makeOwnPage('Solo Shared', 1));
      }),
      http.get('http://localhost:8080/api/public/recipes', () => {
        discoveryCalls += 1;
        return HttpResponse.json([
          {
            id: 'disc-solo',
            slug: 'disc-solo',
            title: 'Disc Solo',
            description: 'A public recipe',
            servings: 4,
            prepTimeMin: 10,
            cookTimeMin: 25,
            imageUrl: null,
            visibility: 'public',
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
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Solo Own 0')).toBeInTheDocument();
    });
    await scrollWindowToEnd();
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 300));
    });
    expect(ownCalls).toBe(1);
    expect(sharedCalls).toBe(1);
    expect(discoveryCalls).toBe(1);
    resetWindowScroll();
  });

  test('a failed discovery next page keeps its rows and shows no first-load error', async () => {
    let discoveryCalls = 0;
    server.use(
      http.get('http://localhost:8080/api/public/recipes', ({request}) => {
        const offset = Number(
          new URL(request.url).searchParams.get('offset') ?? 0,
        );
        discoveryCalls += 1;
        if (offset === 0) {
          return HttpResponse.json(
            Array.from({length: 20}, (_, index) => ({
              id: `discf-${index}`,
              slug: `discf-${index}`,
              title: `DiscF ${index}`,
              description: 'A public recipe',
              servings: 4,
              prepTimeMin: 10,
              cookTimeMin: 25,
              imageUrl: null,
              visibility: 'public',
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
            })),
          );
        }
        return HttpResponse.json({error: 'boom'}, {status: 500});
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('DiscF 0')).toBeInTheDocument();
    });
    await scrollWindowToEnd();
    await waitFor(() => {
      expect(discoveryCalls).toBeGreaterThanOrEqual(2);
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 300));
    });
    expect(screen.getByText('DiscF 0')).toBeInTheDocument();
    expect(
      screen.queryByText(/couldn't load public recipes/i),
    ).not.toBeInTheDocument();
    resetWindowScroll();
  });

  test('shows the discovery error when the public feed fails its first load', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json({error: 'boom'}, {status: 500}),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(
        screen.getByText(
          "We couldn't load public recipes. Check your connection and try again.",
        ),
      ).toBeInTheDocument();
    });
  });

  test('discovery section shows the search empty title when a search matches no public recipes', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([]),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await userEvent.type(
      screen.getByPlaceholderText('Search recipes…'),
      'zzz',
    );
    await waitFor(() => {
      expect(
        screen.getByText('No public recipes match your search.'),
      ).toBeInTheDocument();
    });
  });

  test('discovery section shows the filter empty title when a filter matches no public recipes', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([]),
      ),
    );
    const user = userEvent.setup();
    await renderWithProviders(<RecipesPage />);
    await user.click(screen.getByRole('button', {name: 'Add a filter'}));
    await user.click(
      screen.getByRole('button', {name: 'Add Ingredient filter'}),
    );
    await user.type(
      await screen.findByRole('textbox', {name: /ingredient/i}),
      'x',
    );
    await waitFor(() => {
      expect(
        screen.getByText('No public recipes match those filters.'),
      ).toBeInTheDocument();
    });
  });

  test('adding then removing the sort filter runs the sort change callbacks', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', {name: 'Add a filter'}));
    await user.click(screen.getByRole('button', {name: 'Add Sort filter'}));
    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: 'Remove Sort filter'}),
      ).toBeInTheDocument();
    });
    // Removing an added filter clears it through its ordinary
    // change callbacks (the bar's clear-on-remove contract), which
    // is what drives the host's sort / sort-direction wrappers.
    await user.click(
      screen.getByRole('button', {name: 'Remove Sort filter'}),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('button', {name: 'Remove Sort filter'}),
      ).not.toBeInTheDocument();
    });
  });

  test('skip closes the cook-log form when no save is pending', async () => {
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Log a cook of Test Recipe'}),
    );
    await waitFor(() => {
      expect(screen.getByText('How did it go?')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Skip'}));
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
  });
});

// The signed-out rendering of this same page (#622): the public-feed
// coverage that used to live in the deleted host Discover page's
// tests folds in here. These render with no auth session, so the
// page takes its public branch — the DS RecipesPage public variant
// driven by the public infinite query.
describe('RecipesPage (signed-out public browse)', () => {
  const makeDiscoveryItem = (
    overrides: Partial<PublicRecipeDiscoveryItem> = {},
  ): PublicRecipeDiscoveryItem => ({
    id: 'public-recipe-1',
    slug: 'shared-pasta',
    title: 'Shared Pasta',
    description: 'A public recipe',
    servings: 4,
    prepTimeMin: 10,
    cookTimeMin: 25,
    imageUrl: null,
    visibility: 'public',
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
    ...overrides,
  });

  test('renders title and no-ratings label from the en-XA Lingui catalog (#465)', async () => {
    await renderWithProviders(<RecipesPage />, {
      locale: 'en-XA',
      withAuth: false,
    });
    await waitFor(() => {
      expect(screen.getByText('Shared Pasta')).toBeInTheDocument();
    });
    expect(screen.getByText('Discover recipes~')).toBeInTheDocument();
    expect(screen.getByText(/No ratings yet~/)).toBeInTheDocument();
  });

  test('renders the empty-feed message from the en-XA Lingui catalog (#465, #616)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([]),
      ),
    );
    await renderWithProviders(<RecipesPage />, {
      locale: 'en-XA',
      withAuth: false,
    });
    await waitFor(() => {
      expect(
        screen.getByText(
          'No public recipes yet \u2014 new dishes show up here as cooks share them.~',
        ),
      ).toBeInTheDocument();
    });
  });

  test('lists public recipes linking to public pages', async () => {
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Shared Pasta')).toBeInTheDocument();
    });
    const link = screen.getByRole('link', {name: /Shared Pasta/i});
    expect(link).toHaveAttribute(
      'href',
      '/recipe/public-recipe-1/shared-pasta',
    );
    expect(screen.getByText(/By Chef Alex/)).toBeInTheDocument();
  });

  test('omits the author byline when the author has no display name (#498)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([makeDiscoveryItem({authorDisplayName: null})]),
      ),
    );
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Shared Pasta')).toBeInTheDocument();
    });
    expect(screen.queryByText(/Anonymous/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^By /)).not.toBeInTheDocument();
  });

  test('shows the empty-feed state when the feed is empty and no search was entered (#616)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([]),
      ),
    );
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(
        screen.getByText(
          'No public recipes yet \u2014 new dishes show up here as cooks share them.',
        ),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/match that search/)).not.toBeInTheDocument();
  });

  test('shows the no-match state when a search was entered and nothing matches (#616)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([]),
      ),
    );
    const user = userEvent.setup();
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await user.type(
      screen.getByPlaceholderText(/Search public recipes/i),
      'zzz',
    );
    await waitFor(() => {
      expect(
        screen.getByText(
          'No public recipes match that search \u2014 try a broader craving.',
        ),
      ).toBeInTheDocument();
    });
  });

  test('shows the filter no-match state when a non-search filter is active and nothing matches (#616)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([]),
      ),
    );
    const user = userEvent.setup();
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await user.click(screen.getByRole('button', {name: 'Add a filter'}));
    await user.click(
      screen.getByRole('button', {name: 'Add Ingredient filter'}),
    );
    await user.type(
      await screen.findByRole('textbox', {name: /ingredient/i}),
      'truffle',
    );
    await waitFor(() => {
      expect(
        screen.getByText(
          'No public recipes match those filters \u2014 try broadening them.',
        ),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/No public recipes yet/)).not.toBeInTheDocument();
  });

  test('filters recipes by search query', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', ({request}) => {
        const search = new URL(request.url).searchParams.get('search');
        if (search === 'curry') {
          return HttpResponse.json([
            makeDiscoveryItem({
              id: 'curry-1',
              slug: 'curry',
              title: 'Public Curry',
            }),
          ]);
        }
        return HttpResponse.json([]);
      }),
    );
    const user = userEvent.setup();
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await user.type(
      screen.getByPlaceholderText(/Search public recipes/i),
      'curry',
    );
    await waitFor(() => {
      expect(screen.getByText('Public Curry')).toBeInTheDocument();
    });
  });

  test('renders the first page without fetching the next one unprompted', async () => {
    const firstPage = Array.from({length: RECIPE_LIST_PAGE_SIZE}, (_, index) =>
      makeDiscoveryItem({
        id: `public-${index}`,
        slug: `public-${index}`,
        title: `Public ${index}`,
      }),
    );
    const secondPage = [
      makeDiscoveryItem({
        id: 'public-extra',
        slug: 'public-extra',
        title: 'Extra Public',
      }),
    ];
    let callCount = 0;
    server.use(
      http.get('http://localhost:8080/api/public/recipes', ({request}) => {
        const offset = Number(
          new URL(request.url).searchParams.get('offset') ?? 0,
        );
        callCount += 1;
        if (offset === 0) {
          return HttpResponse.json(firstPage);
        }
        return HttpResponse.json(secondPage);
      }),
    );

    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Public 0')).toBeInTheDocument();
    });
    expect(callCount).toBe(1);
    expect(screen.queryByText('Extra Public')).not.toBeInTheDocument();
  });

  test('shows the error state when the first load fails', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json({error: 'boom'}, {status: 500}),
      ),
    );
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(
        screen.getByText(/couldn't load public recipes/i),
      ).toBeInTheDocument();
    });
  });

  test('scrolling to the end loads the next public page', async () => {
    let callCount = 0;
    server.use(
      http.get('http://localhost:8080/api/public/recipes', ({request}) => {
        const offset = Number(
          new URL(request.url).searchParams.get('offset') ?? 0,
        );
        callCount += 1;
        if (offset === 0) {
          return HttpResponse.json(
            Array.from({length: RECIPE_LIST_PAGE_SIZE}, (_, index) =>
              makeDiscoveryItem({
                id: `public-${index}`,
                slug: `public-${index}`,
                title: `Public ${index}`,
              }),
            ),
          );
        }
        return HttpResponse.json([
          makeDiscoveryItem({
            id: 'public-extra',
            slug: 'public-extra',
            title: 'Extra Public',
          }),
        ]);
      }),
    );
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Public 0')).toBeInTheDocument();
    });
    await scrollWindowToEnd();
    await waitFor(() => {
      expect(screen.getByText('Extra Public')).toBeInTheDocument();
    });
    // The sentinel recheck after the completed fetch fires the
    // continuation once more; with no next page left it fetches
    // nothing further.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 300));
    });
    expect(callCount).toBe(2);
    resetWindowScroll();
  });

  test('adding then removing the sort filter runs the sort change callbacks', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Shared Pasta')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', {name: 'Add a filter'}));
    await user.click(screen.getByRole('button', {name: 'Add Sort filter'}));
    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: 'Remove Sort filter'}),
      ).toBeInTheDocument();
    });
    await user.click(
      screen.getByRole('button', {name: 'Remove Sort filter'}),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('button', {name: 'Remove Sort filter'}),
      ).not.toBeInTheDocument();
    });
  });
});
