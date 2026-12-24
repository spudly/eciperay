import {readAnalyticsConsent} from '@eciperay/client';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import type {ReactNode} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {Route, Routes} from 'react-router-dom';

import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';

import {AppShell} from './AppShell.js';

const submitUserFeedback = vi.fn();

vi.mock('../lib/env.js', async importOriginal => {
  const actual = await importOriginal<typeof import('../lib/env.js')>();
  return {
    ...actual,
    POSTHOG_KEY: 'phc_test',
    POSTHOG_HOST: 'https://us.i.posthog.com',
  };
});

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {
    ...actual,
    // AppShellPage moved into @eciperay/client (#1033): the host now
    // imports the page from there, so the stub below (see the
    // @spudly/ui mock) must be applied at this layer too — the
    // client's own copy of @spudly/ui is a separate module instance
    // the @spudly/ui mock does not reach.
    AppShellPage: ({
      contextualHeader,
      children,
    }: {
      contextualHeader?: {
        favorite?: {isFavorite: boolean; onPress: () => void};
      };
      children?: ReactNode;
    }) => (
      <div>
        {contextualHeader?.favorite ? (
          <button
            type="button"
            aria-label={
              contextualHeader.favorite.isFavorite
                ? 'Remove from favorites'
                : 'Add to favorites'
            }
            onClick={contextualHeader.favorite.onPress}
          >
            Favorite
          </button>
        ) : null}
        {children}
      </div>
    ),
    readAnalyticsConsent: vi.fn(actual.readAnalyticsConsent),
    useAnalytics: () => ({
      ...actual.createAnalytics(actual.createNoopAnalyticsAdapter(), 'web'),
      submitUserFeedback,
    }),
  };
});

// The DS slim bar renders only at mobile width (measured from layout,
// #1069), which jsdom never produces — so this file stubs AppShellPage
// (at both the @spudly/ui layer and, since the #1033 move, the
// @eciperay/client layer the host actually imports) to surface the
// contextual header the host supplies, and exercises the host's
// favorite wiring (#881) through it. The real-DS rendering of the
// bar is covered in the design-system repo.
vi.mock('@spudly/ui/pages', async importOriginal => {
  const actual = await importOriginal<typeof import('@spudly/ui/pages')>();
  return {
    ...actual,
    AppShellPage: ({
      contextualHeader,
      children,
    }: {
      contextualHeader?: {
        favorite?: {isFavorite: boolean; onPress: () => void};
      };
      children?: ReactNode;
    }) => (
      <div>
        {contextualHeader?.favorite ? (
          <button
            type="button"
            aria-label={
              contextualHeader.favorite.isFavorite
                ? 'Remove from favorites'
                : 'Add to favorites'
            }
            onClick={contextualHeader.favorite.onPress}
          >
            Favorite
          </button>
        ) : null}
        {children}
      </div>
    ),
  };
});

const API = 'http://localhost:8080';

const renderDetailShell = (options?: {withAuth?: boolean}) =>
  renderWithProviders(
    <Routes>
      <Route
        element={<AppShell />}
        path="/recipes/:recipeId/:slug"
      >
        <Route
          index
          element={<div>Page Content</div>}
        />
      </Route>
      <Route
        path="/login"
        element={<div>Sign in page</div>}
      />
    </Routes>,
    {route: '/recipes/recipe-1/test-recipe', ...options},
  );

describe('AppShell recipe detail favorite button (#881)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(readAnalyticsConsent).mockReturnValue('accepted');
  });

  test('reflects the saved state from the saved list and unsaves on press', async () => {
    let unsaveCalled = false;
    server.use(
      http.get(`${API}/api/discovery/saved`, () =>
        HttpResponse.json([{recipeId: 'recipe-1'}]),
      ),
      http.delete(`${API}/api/discovery/saved/:recipeId`, () => {
        unsaveCalled = true;
        return new HttpResponse(null, {status: 204});
      }),
    );
    await renderDetailShell();
    const button = await screen.findByRole('button', {
      name: 'Remove from favorites',
    });
    fireEvent.click(button);
    await waitFor(() => {
      expect(unsaveCalled).toBe(true);
    });
  });

  test('saves on press when the recipe is not yet saved', async () => {
    let saveCalled = false;
    server.use(
      http.get(`${API}/api/discovery/saved`, () => HttpResponse.json([])),
      http.put(`${API}/api/discovery/saved/:recipeId`, () => {
        saveCalled = true;
        return HttpResponse.json({
          userId: 'user-1',
          recipeId: 'recipe-1',
          createdAt: '2026-12-09T00:00:00.000Z',
        });
      }),
    );
    await renderDetailShell();
    const button = await screen.findByRole('button', {
      name: 'Add to favorites',
    });
    fireEvent.click(button);
    await waitFor(() => {
      expect(saveCalled).toBe(true);
    });
  });

  test('sends a signed-out viewer to sign-in instead of saving', async () => {
    await renderDetailShell({withAuth: false});
    const button = await screen.findByRole('button', {
      name: 'Add to favorites',
    });
    fireEvent.click(button);
    expect(await screen.findByText('Sign in page')).toBeInTheDocument();
  });
});
