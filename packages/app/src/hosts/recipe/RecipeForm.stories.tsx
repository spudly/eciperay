import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {RecipeForm} from './RecipeForm';

/**
 * Stories for RecipeForm (#1128 tranche 5 backfill): the
 * app-side host for the design system's RecipeFormPage owns the
 * form state, the tags query, and the image/AI calls, and
 * renders the DS page. The story starts from the empty initial
 * state (the manual-entry composition) under a never-retrying
 * query client, so the tags query fails quietly against the
 * absent API server and the settled story is the blank form;
 * the filled and editing states stay covered by the host's
 * tests.
 */
const meta: Meta<typeof RecipeForm> = {
  title: 'Hosts/Native/RecipeForm',
  component: RecipeForm,
};

export default meta;
type Story = StoryObj<typeof RecipeForm>;

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Empty: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <RecipeForm
        initial={{
          title: '',
          servings: 4,
          ingredients: [],
          instructions: [],
          tagIds: [],
        }}
        submitLabel="Save recipe"
        onSubmit={() => Promise.resolve()}
      />
    </QueryClientProvider>
  ),
};
