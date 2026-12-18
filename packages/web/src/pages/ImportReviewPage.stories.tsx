import type {Meta, StoryObj} from '@storybook/react-vite';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import {ImportReviewPage} from './ImportReviewPage.js';

/**
 * Stories for ImportReviewPage (#1128 tranche 4 backfill): the page loads the imported recipe from the API and renders the @eciperay/client ImportReviewPage with its provenance picker.
 * Storybook has no API server, so the query never settles with
 * data and the settled story is the host's loading state
 * (#667: it renders nothing while its data loads instead of a
 * spinner gate); the loaded surface is covered by the host's
 * MSW-backed tests.
 */
const meta: Meta<typeof ImportReviewPage> = {
  title: 'Hosts/Web/Pages/ImportReviewPage',
  component: ImportReviewPage,
};

export default meta;
type Story = StoryObj<typeof ImportReviewPage>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

export const Loading: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <MemoryRouter initialEntries={['/import/review/recipe-1']}>
        <Routes>
          <Route
            path="/import/review/:recipeId"
            element={<ImportReviewPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  ),
};
