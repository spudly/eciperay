import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {CookingModeHost} from './CookingModeHost.js';

/**
 * Stories for CookingModeHost (#1128 tranche 4 backfill): the
 * host feeds the @eciperay/client CookingModePage the recipe's
 * steps and scaled ingredients from the API. Storybook has no
 * API server, so the recipe never loads and the settled story
 * is the page's loading skeleton (#667) — the host holds the
 * whole cooking view on it until the recipe resolves; the
 * loaded steps and cook-log form are covered by the host's
 * MSW-backed tests.
 */
const meta: Meta<typeof CookingModeHost> = {
  title: 'Hosts/Web/Pages/CookingModeHost',
  component: CookingModeHost,
};

export default meta;
type Story = StoryObj<typeof CookingModeHost>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

export const Loading: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <MemoryRouter initialEntries={['/recipes/recipe-1/cook']}>
        <Routes>
          <Route
            path="/recipes/:recipeId/cook"
            element={<CookingModeHost />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  ),
};
