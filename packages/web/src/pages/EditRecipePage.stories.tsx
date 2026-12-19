import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {EditRecipePage} from './EditRecipePage.js';

/**
 * Stories for EditRecipePage (#1128 tranche 4 backfill): the page loads the recipe from the API and renders the recipe form inside the @eciperay/client EditRecipePage shell.
 * Storybook has no API server, so the query never settles with
 * data and the settled story is the host's loading state
 * (#667: it renders nothing while its data loads instead of a
 * spinner gate); the loaded surface is covered by the host's
 * MSW-backed tests.
 */
const meta: Meta<typeof EditRecipePage> = {
  title: 'Hosts/Web/Pages/EditRecipePage',
  component: EditRecipePage,
};

export default meta;
type Story = StoryObj<typeof EditRecipePage>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

export const Loading: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <MemoryRouter initialEntries={['/recipes/recipe-1/edit']}>
        <Routes>
          <Route
            path="/recipes/:recipeId/edit"
            element={<EditRecipePage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  ),
};
