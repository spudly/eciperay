import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {EditRecipeScreen} from './EditRecipeScreen';

/**
 * Stories for EditRecipeScreen (#1128 tranche 6 backfill): the
 * edit-recipe screen loads the recipe from the API and feeds it
 * to the RecipeForm host inside the design system's
 * EditRecipePage. Storybook has no API server, so the recipe
 * never loads and the screen's settled state is its loading
 * gate, which renders nothing until the recipe resolves; the
 * loaded form stays covered by the screen's tests. The
 * navigation prop is an inert stand-in: nothing in the loading
 * state navigates.
 */
const meta: Meta<typeof EditRecipeScreen> = {
  title: 'Hosts/Native/EditRecipeScreen',
  component: EditRecipeScreen,
};

export default meta;
type Story = StoryObj<typeof EditRecipeScreen>;

type ScreenProps = ComponentProps<typeof EditRecipeScreen>;

const storyRoute = {
  key: 'EditRecipe-story',
  name: 'EditRecipe',
  params: {recipeId: 'recipe-1'},
} as unknown as ScreenProps['route'];

const storyNavigation = {
  goBack: () => {
    // Inert: the story has no stack to leave.
  },
  navigate: () => {
    // Inert: the story has no stack to navigate.
  },
  setOptions: () => {
    // Inert: the story has no header to configure.
  },
} as unknown as ScreenProps['navigation'];

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Loading: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <EditRecipeScreen
        route={storyRoute}
        navigation={storyNavigation}
      />
    </QueryClientProvider>
  ),
};
