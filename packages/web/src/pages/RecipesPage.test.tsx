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
    Object.defineProperty(window, 'scrollY', {value: 100, configurable: true});
    window.dispatchEvent(new Event('scroll'));
  });
};

// The discovery tile's Save toggle (#794 T4) shares the accessible
// name 'Save' with the cook-log form's submit; the toggle carries
// aria-pressed, the form's submit does not.
const formSaveButton = () => {
  const candidates = screen.getAllByRole('button', {name: 'Save'});
  const formSave = candidates.find(
    candidate => candidate.getAttribute('aria-pressed') === null,
  );
  if (!formSave) {
    throw new Error('cook-log form Save button not found');
  }
  return formSave;
};

const resetWindowScroll = () => {
  Object.defineProperty(window, 'scrollY', {value: 0, configurable: true});
};

// Single-search contract (#806, DS #973): the page renders no search
// input or Filters UI of its own — the shell's header search drives
// the list by navigating to /recipes?q=<term>, and this host seeds
// its search state from that param. Tests drive search the same way:
// a button that navigates, exactly as the header form's submit does.
const NavigateButton = ({to, label}: {to: string; label: string}) => {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        void navigate(to);
      }}
    >
      {label}
    </button>
  );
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
// the recipe (the text block's name carries the subtitle), and the
// log-cook control is the row's rating stars (or a single star
// button when unrated). Since the single-search adoption (#806) the
// page renders no search input or Filters UI: search is driven by
// the header search's ?q= param, and any other filter state arrives
// only through saved location state (#468).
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
            totalTimeMin: null,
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
            totalTimeMin: null,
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

  test('lists recipes with the total time when cook time is missing (#899)', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes', () =>
        HttpResponse.json([
          {
            id: '4',
            title: 'Soup',
            servings: 4,
            cookTimeMin: null,
            totalTimeMin: 45,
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
      expect(screen.getByText('Soup')).toBeInTheDocument();
    });
    expect(screen.getByText(/45 min/)).toBeInTheDocument();
  });

  test('lists recipes and searches', async () => {
    await renderWithProviders(
      <>
        <NavigateButton
          to="/recipes?q=Nonexistent"
          label="Header search"
        />
        <RecipesPage />
      </>,
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // No in-page search input exists anymore (#806): the header
    // search is the only search surface.
    expect(
      screen.queryByPlaceholderText('Search recipes…'),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', {name: 'Header search'}));
    await waitFor(() => {
      expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    });
  });

  test('discovery section shows the empty-feed title when the ranked feed is empty and no search was entered (#616, #794 tranche 2)', async () => {
    server.use(
      http.get('http://localhost:8080/api/discovery/feed', () =>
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
      totalTimeMin: null,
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
    await userEvent.click(formSaveButton());
    await waitFor(() => {
      expect(screen.queryByText('How did it go?')).not.toBeInTheDocument();
    });
    expect(postedBody).toEqual({
      authorStarRating: 4,
      notes: 'Weeknight favorite',
    });
  });

  // The DS page renders the heading from the host's `title` prop
  // (#984) — heading navigation must be able to identify the
  // screen.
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
    await renderWithProviders(
      <>
        <NavigateButton
          to="/recipes?q=Nonexistent"
          label="Header search"
        />
        <NavigateButton
          to="/recipes"
          label="Clear header search"
        />
        <RecipesPage />
      </>,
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
    // The header search filters the row out of the list.
    await userEvent.click(screen.getByRole('button', {name: 'Header search'}));
    await waitFor(() => {
      expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Clear header search'}),
    );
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
    await renderWithProviders(
      <>
        <NavigateButton
          to="/recipes?q=Nonexistent"
          label="Header search"
        />
        <NavigateButton
          to="/recipes"
          label="Clear header search"
        />
        <RecipesPage />
      </>,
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
    await userEvent.click(
      screen.getByRole('radio', {name: 'Rate 4 out of 5 stars'}),
    );
    await userEvent.click(formSaveButton());
    // The row leaves (its pending form unmounts with it) and returns.
    await userEvent.click(screen.getByRole('button', {name: 'Header search'}));
    await waitFor(() => {
      expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    });
    await userEvent.click(
      screen.getByRole('button', {name: 'Clear header search'}),
    );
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
    await userEvent.click(formSaveButton());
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

  test('renders own title from the en-XA Lingui catalog (#465)', async () => {
    await renderWithProviders(<RecipesPage />, {locale: 'en-XA'});
    await waitFor(() => {
      expect(screen.getByText('Your recipes~')).toBeInTheDocument();
    });
    // Discovery tiles carry no byline in any locale (#794 T4).
    expect(screen.queryByText(/By Chef Alex/)).not.toBeInTheDocument();
  });

  test('omits the byline on discovery rows whose author has no display name (#498)', async () => {
    server.use(
      http.get('http://localhost:8080/api/discovery/feed', () =>
        HttpResponse.json([
          {
            id: 'public-recipe-1',
            slug: 'shared-pasta',
            title: 'Shared Pasta',
            description: 'A public recipe',
            servings: 4,
            prepTimeMin: 10,
            cookTimeMin: 25,
            totalTimeMin: null,
            imageUrl: null,
            visibility: 'public',
            authorDisplayName: null,
            authorId: 'chef-alex-user-id',
            discoveryScore: 3,
            fromFollowee: false,
            savedByFollowee: false,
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
    // The seeded search drives the list query (#806): 'Test' matches
    // the own recipe, and the shared row it does not match is gone.
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
    });
    // And there is no in-page search input for it to seed (#806).
    expect(
      screen.queryByPlaceholderText('Search recipes…'),
    ).not.toBeInTheDocument();
  });

  test('seeds filters from location state saved by an earlier visit (#468)', async () => {
    await renderWithProviders(<RecipesPage />, {
      routerProps: {
        initialEntries: [
          {pathname: '/recipes', state: {recipeListFilters: {search: 'Test'}}},
        ],
      },
    });
    // The saved search still seeds the list state (#468): 'Test'
    // matches the own recipe and filters the shared row out.
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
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
              void navigate('/recipes?q=Test');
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
    // The header search PUSHES its own entry seeded from `q` (#806);
    // the seeded search state is written to that entry's location
    // state with replace, never a push of its own (#468).
    await userEvent.click(screen.getByRole('button', {name: 'Header search'}));
    await waitFor(() => {
      expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
    });
    // Let the debounced sync write settle, so the header-search
    // entry's location state holds the seeded filters before leaving.
    // The wait is act-wrapped: the debounced write lands during it.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
    });
    // Leave for a recipe (a push, as the row link performs), then go
    // Back: the browse remounts seeded from the entry's saved state —
    // the 'Test' search is still applied, so the shared row it does
    // not match stays filtered out.
    await userEvent.click(screen.getByRole('button', {name: 'Open recipe'}));
    await waitFor(() => {
      expect(screen.getByText('Recipe detail')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
    // Back again returns to the original unfiltered browse entry,
    // and one more Back leaves the browse entirely — the filter sync
    // writes added no history entries of their own.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getAllByText('Shared Pasta').length).toBeGreaterThan(0);
    });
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
          <button
            type="button"
            onClick={() => {
              void navigate('/recipes?q=Test');
            }}
          >
            Header search Test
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
    // A header search PUSHES a /recipes entry seeded from `q`:
    // 'Test' still matches the own recipe but filters the shared row
    // out. Let the debounced sync write settle into this entry's
    // state.
    await userEvent.click(
      screen.getByRole('button', {name: 'Header search Test'}),
    );
    await waitFor(() => {
      expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
    });
    // A second header search PUSHES another /recipes entry; React
    // Router does not remount the page, and the new entry seeds from
    // `q` — 'Other' matches nothing in the own list.
    await userEvent.click(screen.getByRole('button', {name: 'Header search'}));
    await waitFor(() => {
      expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    });
    // Back (POP) to the 'Test' entry — still no remount: the page
    // must re-apply that entry's saved filters, not keep the stale
    // 'Other'.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
  });

  test('a fresh Recipes menu arrival resets all filters (#468)', async () => {
    const perfected = makeRecipeDetail({
      id: 'perfected-id',
      title: 'Perfected Soup',
    });
    const idea = makeRecipeDetail({id: 'idea-id', title: 'Idea Soup'});
    server.use(
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        const search = new URL(request.url).searchParams.get('search');
        const items = [perfected, idea];
        if (search) {
          return HttpResponse.json([perfected]);
        }
        return HttpResponse.json(items);
      }),
    );
    const MenuButtons = () => {
      const navigate = useNavigate();
      return (
        <>
          <button
            type="button"
            onClick={() => {
              void navigate('/recipes');
            }}
          >
            Recipes menu
          </button>
          <button
            type="button"
            onClick={() => {
              void navigate('/recipes?q=Soup');
            }}
          >
            Header search
          </button>
        </>
      );
    };
    const user = userEvent.setup();
    await renderWithProviders(
      <>
        <MenuButtons />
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
    // The header search drives the list (#806): its term filters the
    // idea row out. There is no in-page search or Filters UI left to
    // drive it with.
    await user.click(screen.getByRole('button', {name: 'Header search'}));
    await waitFor(() => {
      expect(screen.getByText('Perfected Soup')).toBeInTheDocument();
      expect(screen.queryByText('Idea Soup')).not.toBeInTheDocument();
    });
    expect(
      screen.queryByPlaceholderText('Search recipes…'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Add a filter'}),
    ).not.toBeInTheDocument();
    // A fresh menu arrival PUSHES a stateless /recipes entry and
    // does not remount the page: every filter — not just the search —
    // returns to defaults, so the full list comes back.
    await user.click(screen.getByRole('button', {name: 'Recipes menu'}));
    await waitFor(() => {
      expect(screen.getByText('Perfected Soup')).toBeInTheDocument();
      expect(screen.getByText('Idea Soup')).toBeInTheDocument();
    });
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
              void navigate('/recipes?q=Test');
            }}
          >
            Header search Test
          </button>
          <button
            type="button"
            onClick={() => {
              void navigate('/recipes?q=Shared');
            }}
          >
            Header search Shared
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
    await userEvent.click(
      screen.getByRole('button', {name: 'Header search Test'}),
    );
    await waitFor(() => {
      expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
    });
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
    });
    await userEvent.click(screen.getByRole('button', {name: 'Header search'}));
    await waitFor(() => {
      expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    });
    // Back: the POP restore re-applies 'Test'.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
    // A new header search AFTER the restore: it must sync to its
    // entry like any other (a stale pending-restore marker must not
    // block it). 'Shared' filters the own recipe out and keeps the
    // shared row.
    await userEvent.click(
      screen.getByRole('button', {name: 'Header search Shared'}),
    );
    await waitFor(() => {
      expect(screen.getAllByText('Shared Pasta').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
    });
    await userEvent.click(screen.getByRole('button', {name: 'Open recipe'}));
    await waitFor(() => {
      expect(screen.getByText('Recipe detail')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getAllByText('Shared Pasta').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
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
      {
        routerProps: {
          initialEntries: [
            {
              pathname: '/recipes',
              state: {recipeListFilters: {search: 'Test'}},
            },
          ],
        },
      },
    );
    // This entry's live search is 'Test' (seeded from its saved
    // state, #468): it matches the own recipe and filters the shared
    // row out.
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
    });
    // IMMEDIATELY submit the header search — no debounce settle: the
    // submit flush must keep this entry's current values recorded
    // before the navigation away.
    await userEvent.click(
      screen.getByRole('button', {name: 'Submit header search'}),
    );
    await waitFor(() => {
      expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    });
    // Back restores this entry's 'Test' search.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    expect(screen.queryByText('Shared Pasta')).not.toBeInTheDocument();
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
      expect(screen.getAllByText('Shared Pasta').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Test Recipe')).not.toBeInTheDocument();
    // The header search clearing navigates to bare /recipes; the
    // page filter follows the URL and clears with it.
    await userEvent.click(
      screen.getByRole('button', {name: 'Clear header search'}),
    );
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
      http.get(
        'http://localhost:8080/api/recipes/shared-with-me',
        ({request}) => {
          const offset = Number(
            new URL(request.url).searchParams.get('offset') ?? 0,
          );
          if (offset === 0) {
            return HttpResponse.json(makeOwnPage('SharedNext', 20));
          }
          sharedNextCalls += 1;
          return HttpResponse.json({error: 'boom'}, {status: 500});
        },
      ),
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
    // React logs the boundary-caught error (#1229 tranche 16: the
    // suspense read throws to its section's QueryErrorBoundary); the
    // repo's test setup fails on console.error, so suppress it for
    // this test — the AdminGuard tranche-15 precedent.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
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
    // React logs the boundary-caught error (#1229 tranche 16: the
    // suspense read throws to its section's QueryErrorBoundary); the
    // repo's test setup fails on console.error, so suppress it for
    // this test — the AdminGuard tranche-15 precedent.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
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
    // React logs the boundary-caught error (#1229 tranche 16: the
    // suspense read throws to its section's QueryErrorBoundary); the
    // repo's test setup fails on console.error, so suppress it for
    // this test — the AdminGuard tranche-15 precedent.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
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
      http.get('http://localhost:8080/api/discovery/feed', () => {
        discoveryCalls += 1;
        return HttpResponse.json([
          {
            authorId: 'chef-alex-user-id',
            discoveryScore: 3,
            fromFollowee: false,
            savedByFollowee: false,
            id: 'disc-solo',
            slug: 'disc-solo',
            title: 'Disc Solo',
            description: 'A public recipe',
            servings: 4,
            prepTimeMin: 10,
            cookTimeMin: 25,
            totalTimeMin: null,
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
      http.get('http://localhost:8080/api/discovery/feed', ({request}) => {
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
              totalTimeMin: null,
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

  // Web masonry discovery (#794 tranche 4): the DS page will lay
  // the discovery section out through MasonryGrid
  // (spudly/design-system#1148), which distributes the items it is
  // given round-robin — so the ranked order the host hands over IS
  // the reading order across each masonry row, and a load-more page
  // must append after the previous page, never re-sort or
  // interleave. That ordering is the host's half of the masonry
  // contract, and it is pinned here: two feed pages render as one
  // continuous ranked sequence of permalinks.
  test('discovery items reach the page in ranked order, with load-more pages appended in order (#794 tranche 4)', async () => {
    server.use(
      http.get('http://localhost:8080/api/discovery/feed', ({request}) => {
        const offset = Number(
          new URL(request.url).searchParams.get('offset') ?? 0,
        );
        const count = offset === 0 ? 20 : 3;
        return HttpResponse.json(
          Array.from({length: count}, (_, index) => {
            const n = offset + index;
            return {
              authorId: 'chef-alex-user-id',
              discoveryScore: 100 - n,
              fromFollowee: false,
              savedByFollowee: false,
              id: `discm-${n}`,
              slug: `discm-${n}`,
              title: `DiscM ${n}`,
              description: 'A public recipe',
              servings: 4,
              prepTimeMin: 10,
              cookTimeMin: 25,
              totalTimeMin: null,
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
            };
          }),
        );
      }),
    );
    const {container} = await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('DiscM 0')).toBeInTheDocument();
    });
    await scrollWindowToEnd();
    await waitFor(() => {
      expect(screen.getByText('DiscM 22')).toBeInTheDocument();
    });
    const hrefs = [
      ...container.querySelectorAll('a[href^="/recipe/discm-"]'),
    ].map(anchor => anchor.getAttribute('href'));
    expect(hrefs).toEqual(
      Array.from({length: 23}, (_, n) => `/recipe/discm-${n}/discm-${n}`),
    );
    resetWindowScroll();
  });

  test('shows the discovery error when the ranked feed fails its first load', async () => {
    // React logs the boundary-caught error (#1229 tranche 16: the
    // suspense read throws to its section's QueryErrorBoundary); the
    // repo's test setup fails on console.error, so suppress it for
    // this test — the AdminGuard tranche-15 precedent.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    server.use(
      http.get('http://localhost:8080/api/discovery/feed', () =>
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

  test('own pagination continues while the ranked feed is in its first-page error state', async () => {
    // React logs the boundary-caught error (#1229 tranche 16: the
    // suspense read throws to its section's QueryErrorBoundary); the
    // repo's test setup fails on console.error, so suppress it for
    // this test — the AdminGuard tranche-15 precedent.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // Regression (design-system#559 wiring, the #794 tranche-2 e2e
    // failure): the DS page's discovery pagination instance is
    // gated off while the discovery error shows, so own pagination
    // can only fire through the own instance's `onOwnLoadMore`
    // continuation. With every query wired through the discovery
    // continuation alone, this scroll fetched nothing at all.
    server.use(
      http.get('http://localhost:8080/api/discovery/feed', () =>
        HttpResponse.json({error: 'boom'}, {status: 500}),
      ),
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        const offset = Number(
          new URL(request.url).searchParams.get('offset') ?? 0,
        );
        return HttpResponse.json(
          offset === 0
            ? makeOwnPage('Own', 20)
            : makeOwnPage('Own', 21).slice(20),
        );
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Own 0')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(
        screen.getByText(
          "We couldn't load public recipes. Check your connection and try again.",
        ),
      ).toBeInTheDocument();
    });
    await scrollWindowToEnd();
    await waitFor(() => {
      expect(screen.getByText('Own 20')).toBeInTheDocument();
    });
    resetWindowScroll();
  });

  test('a failed own next page latches its error row and retries manually while the ranked feed is in its error state', async () => {
    // React logs the boundary-caught error (#1229 tranche 16: the
    // suspense read throws to its section's QueryErrorBoundary); the
    // repo's test setup fails on console.error, so suppress it for
    // this test — the AdminGuard tranche-15 precedent.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // The failed-next-page half of the same regression (the e2e
    // manual-retry case): the own next page is never even requested
    // when the discovery gate silences the only continuation, so
    // the load-more error never latches and no retry is offered.
    let failNextPage = true;
    let ownNextCalls = 0;
    server.use(
      http.get('http://localhost:8080/api/discovery/feed', () =>
        HttpResponse.json({error: 'boom'}, {status: 500}),
      ),
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        const offset = Number(
          new URL(request.url).searchParams.get('offset') ?? 0,
        );
        if (offset === 0) {
          return HttpResponse.json(makeOwnPage('Own', 20));
        }
        ownNextCalls += 1;
        if (failNextPage) {
          return HttpResponse.json({error: 'boom'}, {status: 500});
        }
        return HttpResponse.json(makeOwnPage('Own', 21).slice(20));
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Own 0')).toBeInTheDocument();
    });
    await scrollWindowToEnd();
    await waitFor(() => {
      expect(
        screen.getByText("Couldn't load more recipes."),
      ).toBeInTheDocument();
    });
    const attemptsWhenErrorSurfaced = ownNextCalls;
    expect(attemptsWhenErrorSurfaced).toBeGreaterThanOrEqual(1);
    // No further automatic attempts happen while the error stands.
    await scrollWindowToEnd();
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 300));
    });
    expect(ownNextCalls).toBe(attemptsWhenErrorSurfaced);
    // The manual retry loads the page once the endpoint recovers.
    failNextPage = false;
    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
    await waitFor(() => {
      expect(screen.getByText('Own 20')).toBeInTheDocument();
    });
    resetWindowScroll();
  });

  test('discovery section shows the search empty title when a search matches no public recipes', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([]),
      ),
    );
    // The header search supplies the term (#806): /recipes?q=zzz.
    await renderWithProviders(<RecipesPage />, {route: '/recipes?q=zzz'});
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
    // Non-search filters no longer have page UI (#806, DS #973);
    // they reach the host only through saved filter state (#468) —
    // here an ingredient saved by an earlier visit.
    await renderWithProviders(<RecipesPage />, {
      routerProps: {
        initialEntries: [
          {pathname: '/recipes', state: {recipeListFilters: {ingredient: 'x'}}},
        ],
      },
    });
    await waitFor(() => {
      expect(
        screen.getByText('No public recipes match those filters.'),
      ).toBeInTheDocument();
    });
  });

  test('renders no Filters UI or sort chooser on the page (#806)', async () => {
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // The single-search contract removed the page's filter bar and
    // sort chooser entirely: filtering and sorting live in the
    // header search query's syntax (#611).
    expect(
      screen.queryByRole('button', {name: 'Add a filter'}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Add Sort filter'}),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText('Search recipes…'),
    ).not.toBeInTheDocument();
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

describe('RecipesPage discovery actions + saved merge (#794 tranche 2)', () => {
  test('signed-in discovery items carry the four card actions and Save fires the save call', async () => {
    let saveCalls = 0;
    server.use(
      http.put('http://localhost:8080/api/discovery/saved/:id', () => {
        saveCalls += 1;
        return HttpResponse.json(
          {
            userId: 'test-user',
            recipeId: 'public-recipe-1',
            createdAt: '2024-01-01T00:00:00.000Z',
          },
          {status: 201},
        );
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      // The signed-in page renders the title more than once (the
      // pattern the other signed-in tests in this file follow).
      expect(screen.getAllByText('Shared Pasta').length).toBeGreaterThan(0);
    });
    // The DS card renders its actions directly as toggle buttons
    // named by their labels (#1205) — no overflow menu.
    await waitFor(() => {
      expect(screen.getByRole('button', {name: 'Save'})).toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', {name: 'Not interested'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Show less like this'}),
    ).toBeInTheDocument();
    // The feed item carries its author's id, so Follow is offered.
    expect(
      screen.getByRole('button', {name: 'Follow author'}),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', {name: 'Save'}));
    await waitFor(() => {
      expect(saveCalls).toBe(1);
    });
  });

  test('a saved discovery item reads Unsave on its Save toggle', async () => {
    server.use(
      http.get('http://localhost:8080/api/discovery/saved', () =>
        HttpResponse.json([
          {
            userId: 'test-user',
            recipeId: 'public-recipe-1',
            createdAt: '2024-01-01T00:00:00.000Z',
            slug: 'shared-pasta',
            title: 'Shared Pasta',
            description: 'A public recipe',
            servings: 4,
            yieldText: null,
            prepTimeMin: 10,
            cookTimeMin: 25,
            totalTimeMin: null,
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
        ]),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByRole('button', {name: 'Unsave'})).toBeInTheDocument();
    });
    expect(
      screen.queryByRole('button', {name: 'Save'}),
    ).not.toBeInTheDocument();
  });

  test('saved recipes merge into the own list with a Saved badge, not a section', async () => {
    server.use(
      http.get('http://localhost:8080/api/discovery/saved', () =>
        HttpResponse.json([
          {
            userId: 'test-user',
            recipeId: 'saved-recipe-1',
            createdAt: '2024-01-01T00:00:00.000Z',
            slug: 'saved-soup',
            title: 'Saved Soup',
            description: 'A saved recipe',
            servings: 2,
            yieldText: null,
            prepTimeMin: 5,
            cookTimeMin: 15,
            totalTimeMin: null,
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
        ]),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Saved Soup')).toBeInTheDocument();
    });
    expect(screen.getByText('Saved')).toBeInTheDocument();
    // Decision 4b: no distinct Saved section heading.
    expect(screen.queryByText('Saved recipes')).not.toBeInTheDocument();
  });

  test('a saved recipe with no author display name merges in without a byline', async () => {
    // The author byline is omitted entirely when the author has no
    // display name (#498, mirrored in the saved-item mapping): the
    // merged row's subtitle is the discovery meta line alone.
    server.use(
      http.get('http://localhost:8080/api/discovery/saved', () =>
        HttpResponse.json([
          {
            userId: 'test-user',
            recipeId: 'saved-recipe-anon',
            createdAt: '2024-01-01T00:00:00.000Z',
            slug: 'saved-anon-soup',
            title: 'Saved Anon Soup',
            description: 'A saved recipe',
            servings: 2,
            yieldText: null,
            prepTimeMin: 5,
            cookTimeMin: 15,
            totalTimeMin: null,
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
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Saved Anon Soup')).toBeInTheDocument();
    });
    expect(screen.getByText('Saved')).toBeInTheDocument();
    // The saved row itself carries no byline segment (the discovery
    // row below it keeps its own "By Chef Alex" byline): neither of
    // the row's links (image + text) names a "By …" byline.
    const savedLinks = screen.getAllByRole('link', {name: /Saved Anon Soup/});
    expect(savedLinks.length).toBeGreaterThan(0);
    for (const link of savedLinks) {
      expect(link.getAttribute('aria-label')).not.toContain('By ');
    }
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
    totalTimeMin: null,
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

  test('renders title from the en-XA Lingui catalog (#465)', async () => {
    await renderWithProviders(<RecipesPage />, {
      locale: 'en-XA',
      withAuth: false,
    });
    await waitFor(() => {
      expect(screen.getByText('Shared Pasta')).toBeInTheDocument();
    });
    expect(screen.getByText('Discover recipes~')).toBeInTheDocument();
    // Photo-forward tiles (#794 T4) carry no ratings line either.
    expect(screen.queryByText(/No ratings yet/)).not.toBeInTheDocument();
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

  test('does not seed the first render from location state, but applies it on mount (#1317)', async () => {
    // Hydration (#1317): location state is history-entry data a
    // server request cannot carry, so the first render must use
    // server-visible inputs only — the saved filters apply in a
    // mount effect instead. Observable here as the request order:
    // the first list request goes out unfiltered (the render the
    // server would have produced), then the mount-applied saved
    // search drives a second, filtered request.
    const searches: (string | null)[] = [];
    server.use(
      http.get('http://localhost:8080/api/public/recipes', ({request}) => {
        const search = new URL(request.url).searchParams.get('search');
        searches.push(search);
        return HttpResponse.json([
          makeDiscoveryItem({
            title: search ? `Shared ${search}` : 'Shared Pasta',
          }),
        ]);
      }),
    );
    await renderWithProviders(<RecipesPage />, {
      withAuth: false,
      routerProps: {
        initialEntries: [
          {pathname: '/recipes', state: {recipeListFilters: {search: 'Test'}}},
        ],
      },
    });
    await waitFor(() => {
      expect(screen.getByText('Shared Test')).toBeInTheDocument();
    });
    expect(searches[0]).toBeNull();
    expect(searches).toContain('Test');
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
    // Photo-forward tiles (#794 T4): no author line on the tile.
    expect(screen.queryByText(/By Chef Alex/)).not.toBeInTheDocument();
  });

  test('signed-out tiles carry the overlay toggles and a press routes to sign-in without firing a mutation (#1429)', async () => {
    let saveCalls = 0;
    server.use(
      http.put('http://localhost:8080/api/discovery/saved/:id', () => {
        saveCalls += 1;
        return HttpResponse.json({}, {status: 201});
      }),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/recipes"
          element={<RecipesPage />}
        />
        <Route
          path="/login"
          element={<div>Sign in page</div>}
        />
      </Routes>,
      {withAuth: false, routerProps: {initialEntries: ['/recipes']}},
    );
    await waitFor(() => {
      expect(screen.getByText('Shared Pasta')).toBeInTheDocument();
    });
    // The public payload carries no author id, so — exactly as on a
    // signed-in public-search card — no Follow toggle is offered; the
    // three recipe toggles render in their unpressed signed-out state.
    expect(screen.getByRole('button', {name: 'Save'})).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(
      screen.getByRole('button', {name: 'Not interested'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Show less like this'}),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', {name: 'Save'}));
    expect(await screen.findByText('Sign in page')).toBeInTheDocument();
    expect(saveCalls).toBe(0);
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

  test('credits no one on an imported recipe tile — neither provenance author nor importer (#1132, #794 T4)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([
          makeDiscoveryItem({
            authorDisplayName: 'Stephen Sorensen',
            provenance: {
              source: 'import_url',
              detail: 'https://www.lilsipper.com/whipped-greek-yogurt',
              author: 'Lilsipper',
            },
          }),
        ]),
      ),
    );
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Shared Pasta')).toBeInTheDocument();
    });
    // Photo-forward tiles (#794 T4) carry no author line at all, so
    // the tile credits neither the provenance author nor — as #1132
    // requires — the importer.
    expect(screen.queryByText(/By Lilsipper/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Stephen Sorensen/)).not.toBeInTheDocument();
  });

  test('shows no byline on an imported recipe with no provenance author (#1132)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([
          makeDiscoveryItem({
            authorDisplayName: 'Stephen Sorensen',
            provenance: {source: 'import_url', detail: null, author: null},
          }),
        ]),
      ),
    );
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Shared Pasta')).toBeInTheDocument();
    });
    expect(screen.queryByText(/^By /)).not.toBeInTheDocument();
    expect(screen.queryByText(/Stephen Sorensen/)).not.toBeInTheDocument();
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
    // The search arrives via the header search's `q` param (#806):
    // the public page renders no search input of its own.
    await renderWithProviders(<RecipesPage />, {
      withAuth: false,
      route: '/recipes?q=zzz',
    });
    await waitFor(() => {
      expect(
        screen.getByText(
          'No public recipes match that search \u2014 try a broader craving.',
        ),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByPlaceholderText(/Search public recipes/i),
    ).not.toBeInTheDocument();
  });

  test('renders no in-page search or Filters UI on the public page (#806)', async () => {
    await renderWithProviders(<RecipesPage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Shared Pasta')).toBeInTheDocument();
    });
    // Single-search contract: no page-level search field and no
    // Filters chooser — the header search (via `?q=`) is the only
    // search surface, for signed-out viewers too.
    expect(
      screen.queryByPlaceholderText(/Search public recipes/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Add a filter'}),
    ).not.toBeInTheDocument();
  });

  test('shows the filter no-match state when a saved filter matches no public recipes (#616, #845)', async () => {
    server.use(
      http.get('http://localhost:8080/api/public/recipes', () =>
        HttpResponse.json([]),
      ),
    );
    // Non-search filters have no page UI (#806); they reach the
    // public host only through saved filter state (#468) — here an
    // ingredient saved by an earlier visit, seeded by the public
    // host the same way the signed-in host seeds it (#845).
    await renderWithProviders(<RecipesPage />, {
      withAuth: false,
      routerProps: {
        initialEntries: [
          {pathname: '/recipes', state: {recipeListFilters: {ingredient: 'x'}}},
        ],
      },
    });
    await waitFor(() => {
      expect(
        screen.getByText(
          'No public recipes match those filters — try broadening them.',
        ),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/match that search/)).not.toBeInTheDocument();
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
    // The header search's `q` param drives the public list (#806).
    await renderWithProviders(<RecipesPage />, {
      withAuth: false,
      route: '/recipes?q=curry',
    });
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
    // React logs the boundary-caught error (#1229 tranche 16: the
    // suspense read throws to its section's QueryErrorBoundary); the
    // repo's test setup fails on console.error, so suppress it for
    // this test — the AdminGuard tranche-15 precedent.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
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

  // The signed-out 'adding then removing the sort filter' test is
  // retired with the Filters chooser (#806, DS #973): sorting now
  // lives in the header search query's sort: qualifier (#611), and
  // the page renders no sort UI to drive — the absence contract is
  // pinned by 'renders no in-page search or Filters UI' above.
});

describe('RecipesPage browse modes (#794 tranche 3 host adoption)', () => {
  const tag = (id: string, name: string) => ({
    id,
    userId: 'u',
    name,
    color: '',
    isPreset: false,
  });

  test('Categories groups the own list under tag headings, untagged last', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes', () =>
        HttpResponse.json([
          makeRecipeDetail({
            id: 'r-pasta',
            title: 'Pasta',
            slug: 'pasta',
            tags: [tag('t-dinner', 'Dinner')],
          }),
          makeRecipeDetail({
            id: 'r-salad',
            title: 'Salad',
            slug: 'salad',
            tags: [tag('t-lunch', 'Lunch')],
          }),
          makeRecipeDetail({
            id: 'r-soup',
            title: 'Soup',
            slug: 'soup',
            // Explicitly untagged: the shared fixture otherwise
            // defaults every recipe to a Dinner tag.
            tags: [],
          }),
        ]),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Pasta')).toBeInTheDocument();
    });
    // No group headings in the default All mode.
    expect(screen.queryByText('Untagged')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', {name: 'Categories'}));
    await waitFor(() => {
      expect(screen.getByText('Dinner')).toBeInTheDocument();
    });
    expect(screen.getByText('Lunch')).toBeInTheDocument();
    expect(screen.getByText('Untagged')).toBeInTheDocument();
    expect(screen.getByText('Soup')).toBeInTheDocument();
  });

  test('A–Z applies the server title sort and groups under letter headings', async () => {
    const sorts: (string | null)[] = [];
    server.use(
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        sorts.push(new URL(request.url).searchParams.get('sort'));
        return HttpResponse.json([
          makeRecipeDetail({
            id: 'r-banana',
            title: 'Banana Bread',
            slug: 'banana-bread',
          }),
          makeRecipeDetail({
            id: 'r-apple',
            title: 'Apple Pie',
            slug: 'apple-pie',
          }),
        ]);
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Banana Bread')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('tab', {name: 'A–Z'}));
    await waitFor(() => {
      expect(sorts).toContain('title');
    });
    await waitFor(() => {
      expect(screen.getByText('A')).toBeInTheDocument();
    });
    expect(screen.getByText('B')).toBeInTheDocument();
    expect(screen.getByText('Apple Pie')).toBeInTheDocument();
  });

  test('By ingredient picker applies the ingredient filter from the names endpoint', async () => {
    const ingredients: (string | null)[] = [];
    server.use(
      http.get('http://localhost:8080/api/recipes/ingredient-names', () =>
        HttpResponse.json(['Chicken', 'Rice']),
      ),
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        ingredients.push(new URL(request.url).searchParams.get('ingredient'));
        return HttpResponse.json([
          makeRecipeDetail({
            id: 'r-roast',
            title: 'Roast Chicken',
            slug: 'roast-chicken',
          }),
        ]);
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Roast Chicken')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('tab', {name: 'By ingredient'}));
    const picker = await screen.findByLabelText('Ingredient name');
    await userEvent.type(picker, 'chick');
    await userEvent.click(await screen.findByText('Chicken'));
    await waitFor(() => {
      expect(ingredients).toContain('Chicken');
    });
  });

  test('leaving A–Z for All restores the default sort', async () => {
    const sorts: (string | null)[] = [];
    server.use(
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        sorts.push(new URL(request.url).searchParams.get('sort'));
        return HttpResponse.json([
          makeRecipeDetail({
            id: 'r-banana',
            title: 'Banana Bread',
            slug: 'banana-bread',
          }),
          makeRecipeDetail({
            id: 'r-apple',
            title: 'Apple Pie',
            slug: 'apple-pie',
          }),
        ]);
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Banana Bread')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('tab', {name: 'A–Z'}));
    await waitFor(() => {
      expect(sorts).toContain('title');
    });
    await waitFor(() => {
      expect(screen.getByText('A')).toBeInTheDocument();
    });
    // Leaving A–Z while the title sort is still active restores the
    // default newest-first sort and drops the letter groupings.
    await userEvent.click(screen.getByRole('tab', {name: 'All'}));
    await waitFor(() => {
      expect(sorts[sorts.length - 1]).toBe('newest');
    });
    await waitFor(() => {
      expect(screen.queryByText('A')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Apple Pie')).toBeInTheDocument();
  });

  test('removing the selected ingredient clears the ingredient filter', async () => {
    const ingredients: (string | null)[] = [];
    server.use(
      http.get('http://localhost:8080/api/recipes/ingredient-names', () =>
        HttpResponse.json(['Chicken', 'Rice']),
      ),
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        ingredients.push(new URL(request.url).searchParams.get('ingredient'));
        return HttpResponse.json([
          makeRecipeDetail({
            id: 'r-roast',
            title: 'Roast Chicken',
            slug: 'roast-chicken',
          }),
        ]);
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Roast Chicken')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('tab', {name: 'By ingredient'}));
    const picker = await screen.findByLabelText('Ingredient name');
    await userEvent.type(picker, 'chick');
    await userEvent.click(await screen.findByText('Chicken'));
    await waitFor(() => {
      expect(ingredients).toContain('Chicken');
    });
    // The request above starts when the deferred filter key changes,
    // which suspends the sections: the per-section Suspense fallback
    // renders the page composition while the new key fetches, then
    // the content render replaces that subtree (#1229 tranche 16).
    // A button handle grabbed before the content render settles
    // points at the fallback copy's node, which that swap detaches —
    // a click on it never reaches the picker. Wait for the settled
    // content tree (its rows are back) before grabbing the button.
    await waitFor(() => {
      expect(screen.getByText('Roast Chicken')).toBeInTheDocument();
    });
    const removeButton = await screen.findByRole('button', {
      name: 'Remove Chicken',
    });
    await userEvent.click(removeButton);
    // The chip leaves the picker and the filter clears, so a later
    // list request no longer carries the ingredient.
    await waitFor(() => {
      expect(
        screen.queryByRole('button', {name: 'Remove Chicken'}),
      ).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(ingredients[ingredients.length - 1]).not.toBe('Chicken');
    });
  });

  test('a failed background revalidation keeps its rows and its error row retry refetches', async () => {
    // Returning to a cached filter key revalidates the section in
    // the background (#1229 tranche 16). When that revalidation
    // fails, the settled section keeps its rows and reports isError
    // (the old useInfiniteQuery arm), so the load-more error row
    // shows and its Try again refetches the section.
    let failPlainList = false;
    server.use(
      http.get('http://localhost:8080/api/recipes/ingredient-names', () =>
        HttpResponse.json(['Chicken', 'Rice']),
      ),
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        const ingredient = new URL(request.url).searchParams.get(
          'ingredient',
        );
        if (failPlainList && !ingredient) {
          return HttpResponse.json(
            {error: 'List unavailable'},
            {status: 500},
          );
        }
        return HttpResponse.json([
          makeRecipeDetail({
            id: 'r-roast',
            title: 'Roast Chicken',
            slug: 'roast-chicken',
          }),
        ]);
      }),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Roast Chicken')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('tab', {name: 'By ingredient'}));
    const picker = await screen.findByLabelText('Ingredient name');
    await userEvent.type(picker, 'chick');
    await userEvent.click(await screen.findByText('Chicken'));
    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: 'Remove Chicken'}),
      ).toBeInTheDocument();
    });
    // The unfiltered key now fails; removing the ingredient returns
    // to it, and the background revalidation of the cached pages
    // fails with the rows still on screen.
    failPlainList = true;
    await waitFor(() => {
      expect(screen.getByText('Roast Chicken')).toBeInTheDocument();
    });
    await userEvent.click(
      await screen.findByRole('button', {name: 'Remove Chicken'}),
    );
    await waitFor(() => {
      expect(
        screen.getByText("Couldn't load more recipes."),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('Roast Chicken')).toBeInTheDocument();
    // Try again refetches the section; once the endpoint recovers
    // the error row clears.
    failPlainList = false;
    await userEvent.click(screen.getByRole('button', {name: 'Try again'}));
    await waitFor(() => {
      expect(
        screen.queryByText("Couldn't load more recipes."),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByText('Roast Chicken')).toBeInTheDocument();
  });

  test('By ingredient picker surfaces an error when the names endpoint fails', async () => {
    server.use(
      http.get('http://localhost:8080/api/recipes/ingredient-names', () =>
        HttpResponse.json(
          {error: 'Ingredient names unavailable'},
          {status: 500},
        ),
      ),
    );
    await renderWithProviders(<RecipesPage />);
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('tab', {name: 'By ingredient'}));
    const picker = await screen.findByLabelText('Ingredient name');
    await userEvent.type(picker, 'zzz');
    await waitFor(() => {
      // The picker announces the error in its live region and also
      // renders it as an alert, so the message appears twice.
      expect(
        screen.getAllByText("Couldn't load ingredients.").length,
      ).toBeGreaterThan(0);
    });
  });

  test('restores the browse mode saved on an earlier entry on Back (#468)', async () => {
    const BackButton = () => {
      const navigate = useNavigate();
      return (
        <button
          type="button"
          onClick={() => {
            void navigate(-1);
          }}
        >
          Go back
        </button>
      );
    };
    await renderWithProviders(
      <>
        <BackButton />
        <Routes>
          <Route
            path="/recipes"
            element={<RecipesPage />}
          />
        </Routes>
      </>,
      {
        routerProps: {
          initialEntries: [
            {
              pathname: '/recipes',
              state: {recipeListFilters: {}, recipeBrowseMode: 'categories'},
            },
            {
              pathname: '/recipes',
              state: {recipeListFilters: {}, recipeBrowseMode: 'categories'},
            },
            '/recipes',
          ],
          initialIndex: 2,
        },
      },
    );
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    // The plain entry renders the flat All list: no group headings.
    expect(screen.queryByText('Dinner')).not.toBeInTheDocument();
    // Back to the middle entry: its saved Categories mode differs
    // from the current All mode, so the restore applies it and the
    // own list groups under its tag headings.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByText('Dinner')).toBeInTheDocument();
    });
    expect(screen.getByRole('tab', {name: 'Categories'})).toHaveAttribute(
      'aria-selected',
      'true',
    );
    // Back again to the first entry, which saved the same mode:
    // the mode is already active, so nothing changes.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(screen.getByText('Dinner')).toBeInTheDocument();
    });
    expect(screen.getByRole('tab', {name: 'Categories'})).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('leaving A–Z after a Back restore changed the sort does not re-apply the default sort', async () => {
    const sorts: (string | null)[] = [];
    server.use(
      http.get('http://localhost:8080/api/recipes', ({request}) => {
        sorts.push(new URL(request.url).searchParams.get('sort'));
        return HttpResponse.json([
          makeRecipeDetail({
            id: 'r-banana',
            title: 'Banana Bread',
            slug: 'banana-bread',
          }),
        ]);
      }),
    );
    const BackButton = () => {
      const navigate = useNavigate();
      return (
        <button
          type="button"
          onClick={() => {
            void navigate(-1);
          }}
        >
          Go back
        </button>
      );
    };
    await renderWithProviders(
      <>
        <BackButton />
        <Routes>
          <Route
            path="/recipes"
            element={<RecipesPage />}
          />
        </Routes>
      </>,
      {
        routerProps: {
          initialEntries: [
            {
              pathname: '/recipes',
              state: {recipeListFilters: {sort: 'newest', sortDir: 'desc'}},
            },
            '/recipes',
          ],
          initialIndex: 1,
        },
      },
    );
    await waitFor(() => {
      expect(screen.getByText('Banana Bread')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('tab', {name: 'A–Z'}));
    await waitFor(() => {
      expect(sorts).toContain('title');
    });
    // Back restores the earlier entry's filters (sort newest) but
    // that entry saved no browse mode, so A–Z stays active with a
    // non-title sort.
    await userEvent.click(screen.getByRole('button', {name: 'Go back'}));
    await waitFor(() => {
      expect(sorts[sorts.length - 1]).toBe('newest');
    });
    expect(screen.getByRole('tab', {name: 'A–Z'})).toHaveAttribute(
      'aria-selected',
      'true',
    );
    // Leaving A–Z now must not touch the sort again (it is no
    // longer the title sort the mode applied).
    await userEvent.click(screen.getByRole('tab', {name: 'All'}));
    await waitFor(() => {
      expect(screen.getByRole('tab', {name: 'All'})).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });
    expect(sorts[sorts.length - 1]).toBe('newest');
  });
});
