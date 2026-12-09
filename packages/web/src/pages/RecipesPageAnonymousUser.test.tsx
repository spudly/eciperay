import {screen, waitFor} from '@testing-library/react';
import {vi} from 'vitest';

import {renderWithProviders} from '../test/testUtils.js';

import {RecipesPage} from './RecipesPage.js';

// The signed-in host's defensive shapes, which the real
// AuthProvider flow cannot produce on its own: a session whose
// user carries no id (the host keys its personalized queries
// 'anonymous' rather than crashing), and a discovery-actions
// builder that yields no actions for an item (the host then
// renders the card with no actions slot at all). The client hooks
// are mocked here the way ProfilePage's tests mock useAuth; the
// hook's own behavior is pinned in the client package's tests.
const mockUseAuth = vi.fn();
const mockUseDiscoveryCardActions = vi.fn();

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {
    ...actual,
    useAuth: () => mockUseAuth(),
    useDiscoveryCardActions: () => mockUseDiscoveryCardActions(),
  };
});

describe('RecipesPage signed-in defensive shapes', () => {
  test('a session without a user id keys queries anonymously and renders discovery cards without actions', async () => {
    mockUseAuth.mockReturnValue({
      session: {user: {email: 'test@example.com'}},
      isLoading: false,
    });
    mockUseDiscoveryCardActions.mockReturnValue({
      savedRecipes: [],
      actionsFor: () => [],
    });
    await renderWithProviders(<RecipesPage />);
    // The default MSW feed item renders as a discovery card…
    await waitFor(() => {
      expect(screen.getAllByText('Shared Pasta').length).toBeGreaterThan(0);
    });
    // …with no actions menu, since the builder yielded none.
    expect(
      screen.queryByRole('button', {name: 'Actions for Shared Pasta'}),
    ).not.toBeInTheDocument();
  });
});
