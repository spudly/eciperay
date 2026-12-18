import {demoRecipeListFilters} from '@eciperay/client';
import {makeRecipeDetail} from '@eciperay/client/test/fixtures/recipe';
import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {RecipesListView} from './RecipesListView';

/**
 * Stories for RecipesListView (#1128 tranche 5 backfill): the
 * Recipes screen's view maps the list to the design system's
 * RecipesPage; the screen owns the queries and this view is a
 * pure mapping over the demo filter controls and fixture
 * recipes from the shared test fixtures. The story's query
 * client never retries, and the view performs no queries of its
 * own beyond the cook-log mutation it wires, so the settled
 * story is the populated list with no network work; the mapping
 * stays covered by the host's tests.
 */
const meta: Meta<typeof RecipesListView> = {
  title: 'Hosts/Native/RecipesListView',
  component: RecipesListView,
};

export default meta;
type Story = StoryObj<typeof RecipesListView>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Populated: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <RecipesListView
        {...demoRecipeListFilters()}
        isLoading={false}
        recipes={[makeRecipeDetail({title: 'Pasta Night'})]}
        isFetchingNextPage={false}
        onLoadMore={() => {
          // Inert: the story has no next page to fetch.
        }}
      />
    </QueryClientProvider>
  ),
};

export const Loading: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <RecipesListView
        {...demoRecipeListFilters()}
        isLoading
        recipes={[]}
        isFetchingNextPage={false}
        onLoadMore={() => {
          // Inert: the story has no next page to fetch.
        }}
      />
    </QueryClientProvider>
  ),
};
