import {makeRecipeDetail} from '@eciperay/client/test/fixtures/recipe';
import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {RecipeDetailView} from './RecipeDetailView';

/**
 * Stories for RecipeDetailView (#1128 tranche 5 backfill): the
 * recipe detail screen's view maps the recipe and its versions
 * to the design system's RecipeDetailPage, keeping the section
 * queries and mutations app-side. The story passes the shared
 * fixture recipe with no versions and inert callbacks under a
 * never-retrying query client, so the section queries fail
 * quietly against the absent API server and the settled story
 * is the recipe's own sections; the loaded sections stay
 * covered by the host's tests.
 */
const meta: Meta<typeof RecipeDetailView> = {
  title: 'Hosts/Native/RecipeDetailView',
  component: RecipeDetailView,
};

export default meta;
type Story = StoryObj<typeof RecipeDetailView>;

const storyRecipe = makeRecipeDetail({title: 'Pasta Night'});

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Recipe: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <RecipeDetailView
        recipe={storyRecipe}
        displayRecipe={storyRecipe}
        versions={[]}
        currentServings={storyRecipe.servings}
        scaleFactor={1}
        onServingsChange={() => {
          // Inert: the story holds no servings state.
        }}
        onDelete={() => {
          // Inert: the story has nothing to delete.
        }}
        onViewVersion={() => {
          // Inert: the story has no versions to view.
        }}
        onEditVersion={() => {
          // Inert: the story has no versions to edit.
        }}
      />
    </QueryClientProvider>
  ),
};
