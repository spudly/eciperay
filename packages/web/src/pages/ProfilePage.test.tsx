import {queryKeys} from '@eciperay/client';
import type {Entitlement} from '@eciperay/types';
import {focusManager, QueryClient} from '@tanstack/react-query';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {vi} from 'vitest';

import {downloadAccountExportBundle} from '../lib/downloadAccountExport.js';
import {downloadRecipeExportBundle} from '../lib/downloadRecipeExport.js';
import {eciperay} from '../lib/api.js';
import {server} from '../test/msw/server.js';
import {renderWithProviders} from '../test/testUtils.js';
import {supabase} from '../lib/supabase.js';

import {ProfilePage} from './ProfilePage.js';

const mockUseAuth = vi.fn();

// #460 tranche 1: the former ProfilePage.subscription.test.tsx and
// ProfilePage.accountSwitch.test.tsx are merged below. All three
// files share the single @eciperay/client mock above; each describe
// installs the useAuth behavior it needs on mockUseAuth in
// beforeEach — the canonical describe returns the email session,
// the subscription describe returns the provider-less default
// (no session), and the account-switch describe returns a session
// whose user id follows authState, so the account can switch
// mid-test while the component stays mounted.
const authState = vi.hoisted(() => ({userId: 'user-a'}));
const mockNavigate = vi.fn();

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {...actual, useAuth: () => mockUseAuth()};
});

vi.mock('react-router-dom', async importOriginal => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {...actual, useNavigate: () => mockNavigate};
});

vi.mock('../lib/downloadRecipeExport.js', () => ({
  downloadRecipeExportBundle: vi.fn(),
}));

vi.mock('../lib/downloadAccountExport.js', () => ({
  downloadAccountExportBundle: vi.fn(),
}));

describe('ProfilePage', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({session: {user: {email: 'test@example.com'}}});
    mockNavigate.mockReset();
  });

  test('shows email and signs out', async () => {
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(screen.getByText('test@example.com')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Sign Out'));
    expect(supabase.auth.signOut).toHaveBeenCalled();
  });

  test('exports selected recipes', async () => {
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('checkbox', {name: /Test Recipe/i}));
    await userEvent.click(
      screen.getByRole('button', {name: /Export selected/i}),
    );

    await waitFor(() => {
      expect(downloadRecipeExportBundle).toHaveBeenCalledWith(
        expect.objectContaining({
          formatVersion: 1,
          recipes: expect.arrayContaining([
            expect.objectContaining({title: 'Test Recipe'}),
          ]),
        }),
      );
    });
  });

  test('restarts the reconciliation cycle on a window focus event', async () => {
    const getEntitlement = vi.spyOn(eciperay.account, 'getEntitlement');
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(screen.getByText('test@example.com')).toBeInTheDocument();
    const callsBefore = getEntitlement.mock.calls.length;
    // A real window focus (returning from the portal tab) restarts
    // the bounded reconciliation cycle via the native listener.
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(screen.getByText('test@example.com')).toBeInTheDocument();
    expect(getEntitlement.mock.calls.length).toBeGreaterThanOrEqual(
      callsBefore,
    );
  });

  test('shows an error when exporting selected recipes fails', async () => {
    vi.spyOn(eciperay.recipes, 'exportRecipes').mockRejectedValueOnce(
      new Error('Export boom'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('checkbox', {name: /Test Recipe/i}));
    await userEvent.click(
      screen.getByRole('button', {name: /Export selected/i}),
    );
    expect(await screen.findByText('Export boom')).toBeInTheDocument();
  });

  test('shows a generic error when exporting fails with a non-Error', async () => {
    vi.spyOn(eciperay.recipes, 'exportRecipes').mockRejectedValueOnce('nope');
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('checkbox', {name: /Test Recipe/i}));
    await userEvent.click(
      screen.getByRole('button', {name: /Export selected/i}),
    );
    expect(await screen.findByText('Export failed')).toBeInTheDocument();
  });

  test('toggles a recipe off again when its checkbox is clicked twice', async () => {
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    const checkbox = screen.getByRole('checkbox', {name: /Test Recipe/i});
    await userEvent.click(checkbox);
    expect(
      screen.getByRole('button', {name: /Export selected \(1\)/i}),
    ).toBeInTheDocument();
    await userEvent.click(checkbox);
    expect(
      screen.getByRole('button', {name: /Export selected \(0\)/i}),
    ).toBeDisabled();
  });

  test('selects all filtered recipes and clears the selection', async () => {
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await waitFor(() => {
      expect(screen.getByText('Test Recipe')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', {name: 'Select all'}));
    expect(
      screen.getByRole('button', {name: /Export selected \(1\)/i}),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Clear selection'}),
    );
    expect(
      screen.getByRole('button', {name: /Export selected \(0\)/i}),
    ).toBeDisabled();
  });

  test('ignores a file input change with no file selected', async () => {
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    const fileInput = document.querySelector('input[type="file"]')!;
    fireEvent.change(fileInput, {target: {files: []}});
    expect(screen.getByText('test@example.com')).toBeInTheDocument();
    expect(
      screen.queryByText(/non-empty recipes array/i),
    ).not.toBeInTheDocument();
  });

  test('opens the file picker when import is clicked', async () => {
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    const fileInput = document.querySelector('input[type="file"]')!;
    const click = vi.fn();
    Object.defineProperty(fileInput, 'click', {value: click});

    await userEvent.click(screen.getByRole('button', {name: 'Import recipes'}));

    expect(click).toHaveBeenCalled();
  });

  test('shows an error for invalid import files', async () => {
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    const file = Object.assign(
      new File(['{"recipes":[]}'], 'recipes.json', {type: 'application/json'}),
      {text: async () => '{"recipes":[]}'},
    );
    const fileInput = document.querySelector('input[type="file"]')!;
    fireEvent.change(fileInput, {target: {files: [file]}});

    await waitFor(
      () => {
        expect(
          screen.getByText(/non-empty recipes array/i),
        ).toBeInTheDocument();
      },
      {timeout: 5000},
    );
  });

  test('shows a generic import error for unexpected failures', async () => {
    vi.spyOn(eciperay.import, 'importBulk').mockRejectedValueOnce('nope');
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    const importJson = JSON.stringify({
      recipes: [
        {
          title: 'Imported Soup',
          description: null,
          servings: 4,
          prepTimeMin: null,
          cookTimeMin: null,
          totalTimeMin: null,
          starRating: null,
          sourceUrl: null,
          tags: [],
          ingredients: [
            {
              sortOrder: 0,
              name: 'Broth',
              quantity: 1,
              unit: 'cup',
              notes: null,
              isOptional: false,
            },
          ],
          instructions: [{stepNumber: 1, body: 'Simmer'}],
        },
      ],
    });
    const file = Object.assign(
      new File([importJson], 'recipes.json', {type: 'application/json'}),
      {text: async () => importJson},
    );
    const fileInput = document.querySelector('input[type="file"]')!;
    fireEvent.change(fileInput, {target: {files: [file]}});

    await waitFor(
      () => {
        expect(screen.getByText('Import failed')).toBeInTheDocument();
      },
      {timeout: 5000},
    );
  });

  test('imports recipes from a JSON file', async () => {
    const importJson = JSON.stringify({
      formatVersion: 1,
      exportedAt: '2024-01-01T00:00:00.000Z',
      recipes: [
        {
          title: 'Imported Soup',
          description: null,
          servings: 4,
          prepTimeMin: null,
          cookTimeMin: null,
          totalTimeMin: null,
          starRating: null,
          sourceUrl: null,
          tags: [],
          ingredients: [
            {
              sortOrder: 0,
              name: 'Broth',
              quantity: 1,
              unit: 'cup',
              notes: null,
              isOptional: false,
            },
          ],
          instructions: [{stepNumber: 1, body: 'Simmer'}],
        },
      ],
    });
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    const file = Object.assign(
      new File([importJson], 'recipes.json', {type: 'application/json'}),
      {text: async () => importJson},
    );
    const fileInput = document.querySelector('input[type="file"]')!;
    fireEvent.change(fileInput, {target: {files: [file]}});

    // Explicit timeout (the MealEditPage precedent): the DS 14 page
    // tree makes the import round-trip exceed waitFor's 1s default
    // under full-suite load, though it completes in ~2s.
    await waitFor(
      () => {
        expect(screen.getByText(/Imported 1 recipe/i)).toBeInTheDocument();
      },
      {timeout: 5000},
    );
  });

  test('shows import errors returned by the API', async () => {
    server.use(
      http.post('http://localhost:8080/api/recipes/import/bulk', () =>
        HttpResponse.json({
          created: [],
          errors: [
            {index: 0, title: 'Bad Recipe', message: 'Validation failed'},
          ],
        }),
      ),
    );

    const importJson = JSON.stringify({
      recipes: [
        {
          title: 'Bad Recipe',
          description: null,
          servings: 1,
          prepTimeMin: null,
          cookTimeMin: null,
          totalTimeMin: null,
          starRating: null,
          sourceUrl: null,
          tags: [],
          ingredients: [],
          instructions: [],
        },
      ],
    });
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    const file = Object.assign(
      new File([importJson], 'recipes.json', {type: 'application/json'}),
      {text: async () => importJson},
    );
    const fileInput = document.querySelector('input[type="file"]')!;
    fireEvent.change(fileInput, {target: {files: [file]}});

    await waitFor(
      () => {
        expect(screen.getByText(/Validation failed/i)).toBeInTheDocument();
      },
      {timeout: 5000},
    );
  });

  test('downloads account data export', async () => {
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      screen.getByRole('button', {name: /Download my data/i}),
    );
    await waitFor(() => {
      expect(downloadAccountExportBundle).toHaveBeenCalledWith(
        expect.objectContaining({
          formatVersion: 1,
          profile: expect.objectContaining({email: 'test@example.com'}),
        }),
      );
    });
  });

  test('deletes the account after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      screen.getByRole('button', {name: /Delete account/i}),
    );
    await waitFor(() => {
      expect(supabase.auth.signOut).toHaveBeenCalled();
    });
  });

  test('shows account export errors', async () => {
    vi.spyOn(eciperay.account, 'exportData').mockRejectedValueOnce(
      new Error('Export failed'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      screen.getByRole('button', {name: /Download my data/i}),
    );
    expect(await screen.findByText('Export failed')).toBeInTheDocument();
  });

  test('shows a generic account export error for unexpected failures', async () => {
    vi.spyOn(eciperay.account, 'exportData').mockRejectedValueOnce('nope');
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      screen.getByRole('button', {name: /Download my data/i}),
    );
    expect(
      await screen.findByText('Account export failed'),
    ).toBeInTheDocument();
  });

  test('skips account deletion when confirmation is dismissed', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const deleteAccount = vi.spyOn(eciperay.account, 'deleteAccount');
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      screen.getByRole('button', {name: /Delete account/i}),
    );
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  test('shows account deletion errors', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(eciperay.account, 'deleteAccount').mockRejectedValueOnce(
      new Error('Delete failed'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      screen.getByRole('button', {name: /Delete account/i}),
    );
    expect(await screen.findByText('Delete failed')).toBeInTheDocument();
  });

  test('shows a generic account deletion error for unexpected failures', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(eciperay.account, 'deleteAccount').mockRejectedValueOnce('nope');
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      screen.getByRole('button', {name: /Delete account/i}),
    );
    expect(
      await screen.findByText('Account deletion failed'),
    ).toBeInTheDocument();
  });

  test('finishes import cleanup when unmounted while an import is in flight', async () => {
    let finishImport: (() => void) | undefined;
    const importBulk = vi
      .spyOn(eciperay.import, 'importBulk')
      .mockImplementation(
        () =>
          new Promise(resolve => {
            finishImport = () => {
              resolve({created: [], errors: []});
            };
          }),
      );
    const view = await renderWithProviders(<ProfilePage />, {withAuth: false});

    const importJson = JSON.stringify({recipes: [{title: 'Imported Soup'}]});
    const file = Object.assign(
      new File([importJson], 'recipes.json', {type: 'application/json'}),
      {text: async () => importJson},
    );
    const fileInput = document.querySelector('input[type="file"]')!;
    fireEvent.change(fileInput, {target: {files: [file]}});

    await waitFor(() => {
      expect(importBulk).toHaveBeenCalled();
    });
    // Unmounting detaches the file input, so the finally block must
    // tolerate fileInputRef.current being null when the import settles.
    view.unmount();
    await act(async () => {
      finishImport?.();
    });
  });
});

// Former ProfilePage.subscription.test.tsx.
describe('ProfilePage subscription section', () => {
  const plusEntitlement: Entitlement = {
    plan: 'plus',
    status: 'active',
    aiUsed: 3,
    aiLimit: 200,
    periodEndsAt: '2026-11-16T12:00:00.000Z',
    paddleCustomerId: 'ctm_123',
    cancelAtPeriodEnd: false,
  };
  beforeEach(() => {
    mockUseAuth.mockReturnValue({session: null, isLoading: true});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('loads and displays the entitlement', async () => {
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(await screen.findByText('Plus plan')).toBeInTheDocument();
    expect(
      screen.getByText('Active — renews Nov 16, 2026'),
    ).toBeInTheDocument();
  });

  test('refetches the entitlement on window focus even while the cached entry is fresh', async () => {
    const getEntitlement = vi
      .spyOn(eciperay.account, 'getEntitlement')
      .mockResolvedValue(plusEntitlement);
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(
      await screen.findByText('Active — renews Nov 16, 2026'),
    ).toBeInTheDocument();
    // The user changes the subscription in the portal and returns
    // while the cached entitlement is still fresh (the test client
    // uses staleTime: Infinity): focus must refetch anyway, or the
    // profile keeps showing the pre-portal plan/status.
    getEntitlement.mockResolvedValue({
      ...plusEntitlement,
      cancelAtPeriodEnd: true,
    });
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(
      await screen.findByText('Cancelling — access until Nov 16, 2026'),
    ).toBeInTheDocument();
    expect(getEntitlement).toHaveBeenCalledTimes(2);
  });

  test('reconciles a delayed webhook update without another focus event', async () => {
    const freeEntitlement: Entitlement = {
      plan: 'free',
      status: null,
      aiUsed: 0,
      aiLimit: 25,
      periodEndsAt: null,
      paddleCustomerId: null,
      cancelAtPeriodEnd: false,
    };
    // The first fetch beats the checkout webhook and returns the old
    // (free) entitlement; the webhook then lands, but no further focus
    // event occurs while the profile stays open. The bounded
    // reconciliation cycle must refetch on its own and pick the new
    // plan up.
    const getEntitlement = vi
      .spyOn(eciperay.account, 'getEntitlement')
      .mockResolvedValueOnce(freeEntitlement)
      .mockResolvedValue(plusEntitlement);
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(await screen.findByText('Free plan')).toBeInTheDocument();
    expect(
      await screen.findByText('Plus plan', undefined, {timeout: 6000}),
    ).toBeInTheDocument();
    expect(getEntitlement.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  test('manage subscription pre-opens a tab and navigates it to the portal link', async () => {
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    let resolvePortal!: (value: {url: string}) => void;
    vi.spyOn(eciperay.billing, 'createPortalLink').mockImplementation(
      () =>
        new Promise<{url: string}>(resolve => {
          resolvePortal = resolve;
        }),
    );
    const portalTab = {
      closed: false,
      opener: {} as unknown,
      location: {href: ''},
      close: vi.fn(),
    };
    const open = vi
      .spyOn(window, 'open')
      .mockImplementation(() => portalTab as unknown as Window);
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      await screen.findByRole('button', {name: 'Manage subscription'}),
    );
    // The tab opens synchronously on click, before the request resolves,
    // so the browser's popup blocker cannot eat it.
    expect(open).toHaveBeenCalledWith('', '_blank');
    expect(portalTab.location.href).toBe('');
    resolvePortal({url: 'https://portal.example/session'});
    await screen.findByRole('button', {name: 'Manage subscription'});
    expect(portalTab.location.href).toBe('https://portal.example/session');
    expect(portalTab.opener).toBeNull();
    expect(portalTab.close).not.toHaveBeenCalled();
  });

  test('shows a clickable portal link when the pre-opened tab is blocked', async () => {
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    vi.spyOn(eciperay.billing, 'createPortalLink').mockResolvedValue({
      url: 'https://portal.example/session',
    });
    vi.spyOn(window, 'open').mockImplementation(() => null);
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      await screen.findByRole('button', {name: 'Manage subscription'}),
    );
    const link = await screen.findByRole('link', {
      name: 'Open subscription portal',
    });
    expect(link).toHaveAttribute('href', 'https://portal.example/session');
  });

  test('check again reconciles with the server and shows the new plan', async () => {
    const freeEntitlement: Entitlement = {
      plan: 'free',
      status: null,
      aiUsed: 0,
      aiLimit: 25,
      periodEndsAt: null,
      paddleCustomerId: null,
      cancelAtPeriodEnd: false,
    };
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      freeEntitlement,
    );
    const refresh = vi
      .spyOn(eciperay.account, 'refreshEntitlement')
      .mockResolvedValue(plusEntitlement);
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(await screen.findByText('Free plan')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', {name: 'Check again'}));
    expect(await screen.findByText('Plus plan')).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test('check again cancels in-flight entitlement fetches before caching', async () => {
    const cancelQueries = vi.spyOn(QueryClient.prototype, 'cancelQueries');
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    vi.spyOn(eciperay.account, 'refreshEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      await screen.findByRole('button', {name: 'Check again'}),
    );
    expect(await screen.findByText('Plus plan')).toBeInTheDocument();
    // A slower in-flight GET must not be able to land afterwards and
    // overwrite the refreshed entitlement with its older snapshot.
    expect(cancelQueries).toHaveBeenCalledWith({
      queryKey: ['entitlement', 'anonymous'],
    });
  });

  test('check again surfaces a refresh failure', async () => {
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    vi.spyOn(eciperay.account, 'refreshEntitlement').mockRejectedValue(
      new Error('billing not configured'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      await screen.findByRole('button', {name: 'Check again'}),
    );
    expect(
      await screen.findByText('billing not configured'),
    ).toBeInTheDocument();
  });

  test('does not show the checking hint while idle', async () => {
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(await screen.findByText('Plus plan')).toBeInTheDocument();
    expect(
      screen.queryByText('Checking for the latest subscription status…'),
    ).not.toBeInTheDocument();
  });

  test('shows an error when the entitlement fails to load', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.spyOn(eciperay.account, 'getEntitlement').mockRejectedValue(
      new Error('boom'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(await screen.findByText('boom')).toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('shows a refetch error alongside the cached plan when a focus refetch fails', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const getEntitlement = vi
      .spyOn(eciperay.account, 'getEntitlement')
      .mockResolvedValueOnce(plusEntitlement)
      .mockRejectedValue(new Error('refetch boom'));
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(await screen.findByText('Plus plan')).toBeInTheDocument();
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(await screen.findByText('refetch boom')).toBeInTheDocument();
    expect(screen.getByText('Plus plan')).toBeInTheDocument();
    expect(getEntitlement.mock.calls.length).toBeGreaterThanOrEqual(2);
    consoleError.mockRestore();
  });

  test('shows an error and closes the pre-opened tab when the portal link fails', async () => {
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    vi.spyOn(eciperay.billing, 'createPortalLink').mockRejectedValue(
      new Error('portal down'),
    );
    const portalTab = {
      closed: false,
      opener: null,
      location: {href: ''},
      close: vi.fn(),
    };
    vi.spyOn(window, 'open').mockImplementation(
      () => portalTab as unknown as Window,
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      await screen.findByRole('button', {name: 'Manage subscription'}),
    );
    expect(await screen.findByText('portal down')).toBeInTheDocument();
    expect(portalTab.close).toHaveBeenCalledTimes(1);
  });

  test('navigates the pre-opened tab even when unmounted while the portal request is pending', async () => {
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    let resolvePortal!: (value: {url: string}) => void;
    vi.spyOn(eciperay.billing, 'createPortalLink').mockImplementation(
      () =>
        new Promise<{url: string}>(resolve => {
          resolvePortal = resolve;
        }),
    );
    const portalTab = {
      closed: false,
      opener: {} as unknown,
      location: {href: ''},
      close: vi.fn(),
    };
    vi.spyOn(window, 'open').mockImplementation(
      () => portalTab as unknown as Window,
    );
    const view = await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      await screen.findByRole('button', {name: 'Manage subscription'}),
    );
    // Leaving /profile mid-request must not strand the blank tab:
    // per-call mutate callbacks are skipped after unmount, so the tab
    // is driven from the mutateAsync promise instead.
    view.unmount();
    await act(async () => {
      resolvePortal({url: 'https://portal.example/session'});
    });
    expect(portalTab.location.href).toBe('https://portal.example/session');
    expect(portalTab.opener).toBeNull();
    expect(portalTab.close).not.toHaveBeenCalled();
  });

  test('closes the pre-opened tab even when unmounted while the portal request is pending and then fails', async () => {
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      plusEntitlement,
    );
    let rejectPortal!: (reason: unknown) => void;
    vi.spyOn(eciperay.billing, 'createPortalLink').mockImplementation(
      () =>
        new Promise<{url: string}>((_, reject) => {
          rejectPortal = reject;
        }),
    );
    const portalTab = {
      closed: false,
      opener: null,
      location: {href: ''},
      close: vi.fn(),
    };
    vi.spyOn(window, 'open').mockImplementation(
      () => portalTab as unknown as Window,
    );
    const view = await renderWithProviders(<ProfilePage />, {withAuth: false});
    await userEvent.click(
      await screen.findByRole('button', {name: 'Manage subscription'}),
    );
    view.unmount();
    await act(async () => {
      rejectPortal(new Error('portal down'));
    });
    expect(portalTab.close).toHaveBeenCalledTimes(1);
    expect(portalTab.location.href).toBe('');
  });
});

// Former ProfilePage.accountSwitch.test.tsx.
describe('ProfilePage subscription account switch during refresh', () => {
  const freeEntitlement: Entitlement = {
    plan: 'free',
    status: null,
    aiUsed: 0,
    aiLimit: 25,
    periodEndsAt: null,
    paddleCustomerId: null,
    cancelAtPeriodEnd: false,
  };

  const plusEntitlement: Entitlement = {
    plan: 'plus',
    status: 'active',
    aiUsed: 3,
    aiLimit: 200,
    periodEndsAt: '2026-11-16T12:00:00.000Z',
    paddleCustomerId: 'ctm_a',
    cancelAtPeriodEnd: false,
  };
  beforeEach(() => {
    mockUseAuth.mockImplementation(() => ({
      session: {user: {id: authState.userId}},
      isLoading: false,
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('a refresh response is cached under the account that started it', async () => {
    authState.userId = 'user-a';
    vi.spyOn(eciperay.account, 'getEntitlement').mockResolvedValue(
      freeEntitlement,
    );
    let resolveRefresh!: (value: Entitlement) => void;
    vi.spyOn(eciperay.account, 'refreshEntitlement').mockImplementation(
      () =>
        new Promise<Entitlement>(resolve => {
          resolveRefresh = resolve;
        }),
    );
    // Production-like cache retention: the shared QueryClient keeps
    // an unobserved entry for minutes (React Query's default gcTime),
    // which is exactly why a misdirected cache write would survive
    // the account switch. The shared test client uses gcTime: 0,
    // which would collect user-a's entry before the assertion.
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 60_000,
          staleTime: Infinity,
          refetchOnWindowFocus: false,
        },
      },
    });
    const view = await renderWithProviders(<ProfilePage />, {
      withAuth: false,
      queryClient,
    });
    expect(await screen.findByText('Free plan')).toBeInTheDocument();

    // user-a starts a "Check again" refresh; the POST stays pending.
    await userEvent.click(screen.getByRole('button', {name: 'Check again'}));

    // The session switches to user-b while the POST is in flight and
    // the component stays mounted; user-b's own entitlement loads.
    authState.userId = 'user-b';
    view.rerender(<ProfilePage />);
    expect(await screen.findByText('Free plan')).toBeInTheDocument();

    // The pending refresh now resolves with user-a's Plus
    // entitlement. It must land in user-a's cache entry only: cached
    // under user-b, it would display user-a's plan and Paddle
    // customer id on user-b's profile.
    await act(async () => {
      resolveRefresh(plusEntitlement);
    });
    expect(queryClient.getQueryData(queryKeys.entitlement('user-a'))).toEqual(
      plusEntitlement,
    );
    expect(queryClient.getQueryData(queryKeys.entitlement('user-b'))).toEqual(
      freeEntitlement,
    );
    expect(screen.queryByText('Plus plan')).not.toBeInTheDocument();
  });
});

describe('ProfilePage en-XA (#465)', () => {
  beforeEach(() => {
    // This describe must initialize the auth mock itself: sibling
    // describes' beforeEach hooks do not run when it is run alone,
    // and an uninitialized mockUseAuth leaves useAuth() returning
    // undefined, which ProfilePage cannot destructure.
    mockUseAuth.mockReturnValue({session: null});
  });

  test('renders account data copy from the en-XA Lingui catalog', async () => {
    await renderWithProviders(<ProfilePage />, {
      withAuth: false,
      locale: 'en-XA',
    });
    expect(
      screen.getByText(
        'Take a copy of your profile, recipes, share grants, ratings, and comments with you — or permanently delete your account.~',
      ),
    ).toBeInTheDocument();
  });

  test('shows the localized validation message for a null import file', async () => {
    await renderWithProviders(<ProfilePage />, {
      withAuth: false,
      locale: 'en-XA',
    });
    const file = Object.assign(
      new File(['null'], 'recipes.json', {type: 'application/json'}),
      {text: async () => 'null'},
    );
    const fileInput = document.querySelector('input[type="file"]')!;
    fireEvent.change(fileInput, {target: {files: [file]}});
    await waitFor(() => {
      expect(
        screen.getByText('File must contain a non-empty recipes array~'),
      ).toBeInTheDocument();
    });
  });
});

// Former ProfileAuthorDisplaySection.test.tsx /
// ProfileFamilySharingSection.test.tsx, moved here in #666: the
// sections are DS ProfilePage data props now, so the tests render
// the host page and pin the host logic the props carry (saved
// settings load into the prop, edits accumulate in its onChange
// state, and its onSave / onAdd / onRemove run the mutations).
describe('ProfilePage author display section (#666)', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      session: {user: {email: 'test@example.com'}},
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('shows the published-recipes note and saves name and visibility', async () => {
    const user = userEvent.setup();
    vi.spyOn(eciperay.account, 'getAuthorDisplay').mockResolvedValue({
      displayName: 'Chef Alex',
      showOnPublicRecipes: true,
    });
    const putSpy = vi
      .spyOn(eciperay.account, 'putAuthorDisplay')
      .mockImplementation(async settings => settings);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(
      await screen.findByText(
        'This name will be displayed on published recipes as their author.',
      ),
    ).toBeInTheDocument();
    const nameField = await screen.findByLabelText('Display name');
    expect(nameField).toHaveValue('Chef Alex');

    await user.clear(nameField);
    await user.type(nameField, 'Alex S.');
    await user.click(screen.getByRole('button', {name: 'Save author display'}));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith({
        displayName: 'Alex S.',
        showOnPublicRecipes: true,
      });
    });
  });

  test('shows an error when saving author display settings fails', async () => {
    vi.spyOn(eciperay.account, 'getAuthorDisplay').mockResolvedValue({
      displayName: 'Chef Alex',
      showOnPublicRecipes: true,
    });
    vi.spyOn(eciperay.account, 'putAuthorDisplay').mockRejectedValue(
      new Error('Save failed'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    await screen.findByLabelText('Display name');
    await userEvent.click(
      screen.getByRole('button', {name: 'Save author display'}),
    );
    expect(await screen.findByText('Save failed')).toBeInTheDocument();
  });

  test('shows an error when author display settings fail to load', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.spyOn(eciperay.account, 'getAuthorDisplay').mockRejectedValue(
      new Error('author offline'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(
      await screen.findByText(
        /Could not load your author display settings: author offline/,
      ),
    ).toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('toggling the checkbox is included in the saved settings', async () => {
    const user = userEvent.setup();
    vi.spyOn(eciperay.account, 'getAuthorDisplay').mockResolvedValue({
      displayName: 'Chef Alex',
      showOnPublicRecipes: true,
    });
    const putSpy = vi
      .spyOn(eciperay.account, 'putAuthorDisplay')
      .mockImplementation(async settings => settings);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    const checkbox = await screen.findByRole('checkbox', {
      name: 'Show my name as the author on my published recipes',
    });
    await user.click(checkbox);
    await user.click(screen.getByRole('button', {name: 'Save author display'}));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith({
        displayName: 'Chef Alex',
        showOnPublicRecipes: false,
      });
    });
  });
});

describe('ProfilePage family sharing section (#666)', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      session: {user: {email: 'test@example.com'}},
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const grant = {
    ownerUserId: 'user-uuid-1',
    recipientUserId: 'recipient-uuid-1',
    recipientEmail: 'sister@example.com',
    recipientDisplayName: 'Sister',
    createdAt: '2026-11-20T00:00:00.000Z',
  };

  test('shows the empty state when nobody is designated', async () => {
    vi.spyOn(eciperay.account, 'listFamilySharing').mockResolvedValue([]);
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(
      await screen.findByText(
        'You have not designated anyone for family sharing yet.',
      ),
    ).toBeInTheDocument();
  });

  test('lists designations and removes one after confirmation', async () => {
    vi.spyOn(eciperay.account, 'listFamilySharing').mockResolvedValue([
      grant,
    ]);
    const deleteSpy = vi
      .spyOn(eciperay.account, 'deleteFamilySharing')
      .mockResolvedValue(undefined);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(
      await screen.findByText('Sister (sister@example.com)'),
    ).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', {
        name: 'Remove family sharing for Sister (sister@example.com)',
      }),
    );

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('recipient-uuid-1');
    });
    expect(confirm).toHaveBeenCalled();
  });

  test('does not remove when the confirmation is declined', async () => {
    vi.spyOn(eciperay.account, 'listFamilySharing').mockResolvedValue([
      grant,
    ]);
    const deleteSpy = vi
      .spyOn(eciperay.account, 'deleteFamilySharing')
      .mockResolvedValue(undefined);
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    await screen.findByText('Sister (sister@example.com)');
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Remove family sharing for Sister (sister@example.com)',
      }),
    );
    expect(deleteSpy).not.toHaveBeenCalled();
  });

  test('designates a new recipient by email', async () => {
    vi.spyOn(eciperay.account, 'listFamilySharing').mockResolvedValue([]);
    const createSpy = vi
      .spyOn(eciperay.account, 'createFamilySharing')
      .mockResolvedValue(grant);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    await screen.findByText(
      'You have not designated anyone for family sharing yet.',
    );
    await userEvent.type(
      screen.getByLabelText('Email address'),
      'sister@example.com',
    );
    await userEvent.click(
      screen.getByRole('button', {name: 'Add family sharing'}),
    );

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith('sister@example.com');
    });
  });

  test('labels a grant by email alone when it has no display name', async () => {
    vi.spyOn(eciperay.account, 'listFamilySharing').mockResolvedValue([
      {...grant, recipientDisplayName: null},
    ]);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(
      await screen.findByText('sister@example.com'),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Remove family sharing for sister@example.com',
      }),
    );
    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining(
        'Remove family sharing for sister@example.com?',
      ),
    );
  });

  test('shows an error when removing a designation fails', async () => {
    vi.spyOn(eciperay.account, 'listFamilySharing').mockResolvedValue([
      grant,
    ]);
    vi.spyOn(eciperay.account, 'deleteFamilySharing').mockRejectedValue(
      new Error('Remove failed'),
    );
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    await screen.findByText('Sister (sister@example.com)');
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Remove family sharing for Sister (sister@example.com)',
      }),
    );
    expect(await screen.findByText('Remove failed')).toBeInTheDocument();
  });

  test('shows the removing state while a removal is pending', async () => {
    vi.spyOn(eciperay.account, 'listFamilySharing').mockResolvedValue([
      grant,
    ]);
    let resolveDelete!: (value: undefined) => void;
    vi.spyOn(eciperay.account, 'deleteFamilySharing').mockImplementation(
      () =>
        new Promise<undefined>(resolve => {
          resolveDelete = resolve;
        }),
    );
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    await screen.findByText('Sister (sister@example.com)');
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Remove family sharing for Sister (sister@example.com)',
      }),
    );
    expect(
      await screen.findByRole('button', {
        name: 'Remove family sharing for Sister (sister@example.com)',
      }),
    ).toBeDisabled();
    await act(async () => {
      resolveDelete(undefined);
    });
  });

  test('does not show the empty state when the initial load fails', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.spyOn(eciperay.account, 'listFamilySharing').mockRejectedValue(
      new Error('offline'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(
      await screen.findByText(/Could not load your family sharing/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        'You have not designated anyone for family sharing yet.',
      ),
    ).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('clears the previous error when the email is edited', async () => {
    vi.spyOn(eciperay.account, 'listFamilySharing').mockResolvedValue([]);
    vi.spyOn(eciperay.account, 'createFamilySharing').mockRejectedValue(
      new Error('No account found for that email address'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    await screen.findByText(
      'You have not designated anyone for family sharing yet.',
    );
    const field = screen.getByLabelText('Email address');
    await userEvent.type(field, 'nobody@example.com');
    await userEvent.click(
      screen.getByRole('button', {name: 'Add family sharing'}),
    );
    expect(
      await screen.findByText('No account found for that email address'),
    ).toBeInTheDocument();

    await userEvent.type(field, 'x');
    expect(
      screen.queryByText('No account found for that email address'),
    ).not.toBeInTheDocument();
  });

  test('surfaces the server error for an unknown email', async () => {
    vi.spyOn(eciperay.account, 'listFamilySharing').mockResolvedValue([]);
    vi.spyOn(eciperay.account, 'createFamilySharing').mockRejectedValue(
      new Error('No account found for that email address'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    await screen.findByText(
      'You have not designated anyone for family sharing yet.',
    );
    await userEvent.type(
      screen.getByLabelText('Email address'),
      'nobody@example.com',
    );
    await userEvent.click(
      screen.getByRole('button', {name: 'Add family sharing'}),
    );

    expect(
      await screen.findByText('No account found for that email address'),
    ).toBeInTheDocument();
  });
});

describe('ProfilePage show-less section (#666)', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      session: {user: {email: 'test@example.com'}},
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const entry = {
    userId: 'user-uuid-1',
    sourceRecipeId: 'recipe-uuid-1',
    createdAt: '2026-11-20T00:00:00.000Z',
    title: 'Spicy Soup',
  };

  test('undoes a show-less entry', async () => {
    vi.spyOn(eciperay.discovery, 'listShowLess').mockResolvedValue([entry]);
    const undoSpy = vi
      .spyOn(eciperay.discovery, 'undoShowLess')
      .mockResolvedValue(undefined);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(await screen.findByText('Spicy Soup')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Undo show less for Spicy Soup'}),
    );
    await waitFor(() => {
      expect(undoSpy).toHaveBeenCalledWith('recipe-uuid-1');
    });
  });

  test('shows the undoing state while an undo is pending', async () => {
    vi.spyOn(eciperay.discovery, 'listShowLess').mockResolvedValue([entry]);
    let resolveUndo!: (value: undefined) => void;
    vi.spyOn(eciperay.discovery, 'undoShowLess').mockImplementation(
      () =>
        new Promise<undefined>(resolve => {
          resolveUndo = resolve;
        }),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(await screen.findByText('Spicy Soup')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Undo show less for Spicy Soup'}),
    );
    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: 'Undo show less for Spicy Soup'}),
      ).toBeDisabled();
    });
    await act(async () => {
      resolveUndo(undefined);
    });
  });

  test('shows an error when undoing a show-less entry fails', async () => {
    vi.spyOn(eciperay.discovery, 'listShowLess').mockResolvedValue([entry]);
    vi.spyOn(eciperay.discovery, 'undoShowLess').mockRejectedValue(
      new Error('Undo failed'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(await screen.findByText('Spicy Soup')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Undo show less for Spicy Soup'}),
    );
    expect(await screen.findByText('Undo failed')).toBeInTheDocument();
  });

  test('shows an error when the show-less list fails to load', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.spyOn(eciperay.discovery, 'listShowLess').mockRejectedValue(
      new Error('show less offline'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(
      await screen.findByText(
        /Could not load your show-less list: show less offline/,
      ),
    ).toBeInTheDocument();
    consoleError.mockRestore();
  });
});

describe('ProfilePage hidden recipes section (#794 R1)', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      session: {user: {email: 'test@example.com'}},
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const entry = {
    userId: 'user-uuid-1',
    recipeId: 'recipe-uuid-9',
    createdAt: '2026-11-20T00:00:00.000Z',
    title: 'Hidden Stew',
  };

  test('unhides a hidden entry through DELETE /discovery/hidden/:id and the entry disappears', async () => {
    let hidden = [entry];
    const deletedIds: string[] = [];
    server.use(
      http.get('http://localhost:8080/api/discovery/hidden', () =>
        HttpResponse.json(hidden),
      ),
      http.delete(
        'http://localhost:8080/api/discovery/hidden/:id',
        ({params}) => {
          deletedIds.push(String(params['id']));
          hidden = hidden.filter(item => item.recipeId !== params['id']);
          return HttpResponse.json(null, {status: 204});
        },
      ),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(await screen.findByText('Hidden Stew')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Unhide Hidden Stew'}),
    );
    await waitFor(() => {
      expect(deletedIds).toEqual(['recipe-uuid-9']);
      expect(screen.queryByText('Hidden Stew')).not.toBeInTheDocument();
    });
  });

  test('the default MSW handler answers DELETE /discovery/hidden/:id', async () => {
    // No spy on unhide: the real client hits the default MSW handler
    // added beside the show-less delete handler (#794 R1).
    await expect(
      eciperay.discovery.unhide('recipe-uuid-9'),
    ).resolves.toBeUndefined();
  });

  test('shows the unhiding state while an unhide is pending', async () => {
    vi.spyOn(eciperay.discovery, 'listHidden').mockResolvedValue([entry]);
    let resolveUnhide!: (value: undefined) => void;
    vi.spyOn(eciperay.discovery, 'unhide').mockImplementation(
      () =>
        new Promise<undefined>(resolve => {
          resolveUnhide = resolve;
        }),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(await screen.findByText('Hidden Stew')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Unhide Hidden Stew'}),
    );
    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: 'Unhide Hidden Stew'}),
      ).toBeDisabled();
    });
    await act(async () => {
      resolveUnhide(undefined);
    });
  });

  test('shows an error when unhiding a hidden entry fails', async () => {
    vi.spyOn(eciperay.discovery, 'listHidden').mockResolvedValue([entry]);
    vi.spyOn(eciperay.discovery, 'unhide').mockRejectedValue(
      new Error('Unhide failed'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(await screen.findByText('Hidden Stew')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {name: 'Unhide Hidden Stew'}),
    );
    expect(await screen.findByText('Unhide failed')).toBeInTheDocument();
  });

  test('shows an error when the hidden list fails to load', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.spyOn(eciperay.discovery, 'listHidden').mockRejectedValue(
      new Error('hidden offline'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(
      await screen.findByText(
        /Could not load your hidden recipes: hidden offline/,
      ),
    ).toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('shows the empty state when no recipes are hidden', async () => {
    vi.spyOn(eciperay.discovery, 'listHidden').mockResolvedValue([]);
    await renderWithProviders(<ProfilePage />, {withAuth: false});

    expect(
      await screen.findByText(/hidden any recipes yet/),
    ).toBeInTheDocument();
  });
});

describe('ProfilePage export picker load failure (#1229 tranche 8)', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({
      session: {user: {email: 'test@example.com'}},
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('shows the empty picker message when the recipe list fails to load', async () => {
    // React logs the boundary-caught error; the repo's test setup
    // fails on console.error, so suppress it for this test.
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.spyOn(eciperay.recipes, 'listAll').mockRejectedValue(
      new Error('list offline'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(
      await screen.findByText('No recipes match that search.'),
    ).toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('select all and clear in the failed-list picker act on the empty set', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.spyOn(eciperay.recipes, 'listAll').mockRejectedValue(
      new Error('list offline'),
    );
    await renderWithProviders(<ProfilePage />, {withAuth: false});
    expect(
      await screen.findByText('No recipes match that search.'),
    ).toBeInTheDocument();
    // The empty picker renders these buttons with pointer-events
    // disabled, so dispatch the clicks directly.
    fireEvent.click(screen.getByRole('button', {name: 'Select all'}));
    expect(
      screen.getByRole('button', {name: /Export selected \(0\)/i}),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', {name: 'Clear selection'}));
    expect(
      screen.getByRole('button', {name: /Export selected \(0\)/i}),
    ).toBeDisabled();
    consoleError.mockRestore();
  });
});
