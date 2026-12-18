import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {EditVersionPage} from './EditVersionPage.js';

/**
 * Stories for EditVersionPage (#1128 tranche 4 backfill): the page loads the recipe version from the API and renders the version form inside the @eciperay/client EditVersionPage shell.
 * Storybook has no API server, so the query never settles with
 * data and the settled story is the host's loading state
 * (#667: it renders nothing while its data loads instead of a
 * spinner gate); the loaded surface is covered by the host's
 * MSW-backed tests.
 */
const meta: Meta<typeof EditVersionPage> = {
  title: 'Hosts/Web/Pages/EditVersionPage',
  component: EditVersionPage,
};

export default meta;
type Story = StoryObj<typeof EditVersionPage>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

export const Loading: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <MemoryRouter initialEntries={['/recipes/recipe-1/versions/version-1/edit']}>
        <Routes>
          <Route
            path="/recipes/:recipeId/versions/:versionId/edit"
            element={<EditVersionPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  ),
};
