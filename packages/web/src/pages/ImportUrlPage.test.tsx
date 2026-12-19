import {act, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {Route, Routes} from 'react-router-dom';

import {eciperay} from '../lib/api.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {ImportUrlPage} from './ImportUrlPage.js';

const {mockTrack} = vi.hoisted(() => ({mockTrack: vi.fn()}));

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {
    ...actual,
    useAnalytics: () => ({track: mockTrack, platform: 'web'}),
  };
});

describe('ImportUrlPage', () => {
  test('imports from url', async () => {
    await renderWithProviders(
      <Routes>
        <Route
          path="/add/url"
          element={<ImportUrlPage />}
        />
        <Route
          path="/import/review/:recipeId"
          element={<div>Review</div>}
        />
      </Routes>,
      {route: '/add/url'},
    );
    await userEvent.type(
      screen.getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(screen.getByText('Review')).toBeInTheDocument();
    });
  });

  test('shows error on failure', async () => {
    server.use(
      http.post('http://localhost:8080/api/recipes/import/url', () =>
        HttpResponse.json({error: 'bad'}, {status: 500}),
      ),
    );
    await renderWithProviders(<ImportUrlPage />, {route: '/add/url'});
    await userEvent.type(
      screen.getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(screen.getByText('bad')).toBeInTheDocument();
    });
  });

  test('tracks recipe_import_failed with http_error on a server failure (#1341)', async () => {
    mockTrack.mockReset();
    server.use(
      http.post('http://localhost:8080/api/recipes/import/url', () =>
        HttpResponse.json({error: 'bad'}, {status: 500}),
      ),
    );
    await renderWithProviders(<ImportUrlPage />, {route: '/add/url'});
    await userEvent.type(
      screen.getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(mockTrack).toHaveBeenCalledWith('recipe_import_failed', {
        source: 'url',
        failure_kind: 'http_error',
        attempted_url: 'https://example.com/recipe',
      });
    });
  });

  test('tracks recipe_import_failed with network_error on the typed network failure (#1341, #1336)', async () => {
    mockTrack.mockReset();
    vi.spyOn(eciperay.import, 'importUrl').mockRejectedValueOnce(
      Object.assign(new Error('Network error: /recipes/import/url'), {
        code: 'network_error',
        status: 0,
      }),
    );
    await renderWithProviders(<ImportUrlPage />, {route: '/add/url'});
    await userEvent.type(
      screen.getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(mockTrack).toHaveBeenCalledWith('recipe_import_failed', {
        source: 'url',
        failure_kind: 'network_error',
        attempted_url: 'https://example.com/recipe',
      });
    });
  });

  test('warns on a duplicate, then imports anyway on resubmit (#296)', async () => {
    server.use(
      http.post(
        'http://localhost:8080/api/recipes/import/url',
        async ({request}) => {
          const body = (await request.json()) as {allowDuplicate?: boolean};
          if (!body.allowDuplicate) {
            return HttpResponse.json(
              {
                error: 'duplicate_recipe',
                message:
                  'This recipe already exists in your library as "Pasta". Import anyway to create a second copy.',
                duplicate: {recipeId: 'recipe-uuid-9', title: 'Pasta'},
              },
              {status: 409},
            );
          }
          return HttpResponse.json(
            {id: 'recipe-uuid-10', title: 'Pasta'},
            {status: 201},
          );
        },
      ),
    );
    await renderWithProviders(
      <Routes>
        <Route
          path="/add/url"
          element={<ImportUrlPage />}
        />
        <Route
          path="/import/review/:recipeId"
          element={<div>Review</div>}
        />
      </Routes>,
      {route: '/add/url'},
    );
    await userEvent.type(
      screen.getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(
        screen.getByText(/already exists in your library/),
      ).toBeInTheDocument();
    });
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(screen.getByText('Review')).toBeInTheDocument();
    });
  });

  test('shows the generic error from the en-XA Lingui catalog for non-Error throws (#465)', async () => {
    vi.spyOn(eciperay.import, 'importUrl').mockRejectedValueOnce('nope');
    await renderWithProviders(<ImportUrlPage />, {
      route: '/add/url',
      locale: 'en-XA',
    });
    await userEvent.type(
      screen.getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(screen.getByText('Import failed~')).toBeInTheDocument();
    });
  });

  test('keeps the duplicate warning when the field is edited back to the warned URL mid-import (#296)', async () => {
    // The duplicate warning records the URL as it was when the import
    // started. Editing the field while that import is still in flight
    // and then editing back to the warned URL must not clear the
    // warning: the resubmit still imports anyway.
    let rejectImport: (error: unknown) => void = () => undefined;
    const pendingImport = new Promise<never>((_resolve, reject) => {
      rejectImport = reject;
    });
    const importUrl = vi
      .spyOn(eciperay.import, 'importUrl')
      .mockImplementationOnce(() => pendingImport)
      .mockResolvedValue({id: 'recipe-uuid-10'} as never);
    await renderWithProviders(
      <Routes>
        <Route
          path="/add/url"
          element={<ImportUrlPage />}
        />
        <Route
          path="/import/review/:recipeId"
          element={<div>Review</div>}
        />
      </Routes>,
      {route: '/add/url'},
    );
    const input = screen.getByPlaceholderText('https://example.com/recipe');
    await userEvent.type(input, 'https://example.com/recipe');
    await userEvent.click(screen.getByText('Import'));
    await userEvent.type(input, 'x');
    await act(async () => {
      rejectImport(
        Object.assign(
          new Error(
            'This recipe already exists in your library as "Pasta". Import anyway to create a second copy.',
          ),
          {code: 'duplicate_recipe'},
        ),
      );
    });
    expect(
      await screen.findByText(/already exists in your library/),
    ).toBeInTheDocument();
    expect(importUrl).toHaveBeenCalledTimes(1);
    await userEvent.type(input, '{Backspace}');
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(screen.getByText('Review')).toBeInTheDocument();
    });
    expect(importUrl).toHaveBeenLastCalledWith(
      'https://example.com/recipe',
      {allowDuplicate: true},
    );
  });

  test('shows human copy, never the raw path, on a network failure (#1336)', async () => {
    vi.spyOn(eciperay.import, 'importUrl').mockRejectedValueOnce(
      Object.assign(new Error('Network error: /recipes/import/url'), {
        code: 'network_error',
        status: 0,
      }),
    );
    await renderWithProviders(<ImportUrlPage />, {route: '/add/url'});
    await userEvent.type(
      screen.getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(
        screen.getByText(/couldn't reach the server to import that recipe/),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText(/Network error: \/recipes\/import\/url/),
    ).not.toBeInTheDocument();
  });

  test('shows generic error for non-Error throws', async () => {
    vi.spyOn(eciperay.import, 'importUrl').mockRejectedValueOnce('nope');
    await renderWithProviders(<ImportUrlPage />, {route: '/add/url'});
    await userEvent.type(
      screen.getByPlaceholderText('https://example.com/recipe'),
      'https://example.com/recipe',
    );
    await userEvent.click(screen.getByText('Import'));
    await waitFor(() => {
      expect(screen.getByText('Import failed')).toBeInTheDocument();
    });
  });
});
