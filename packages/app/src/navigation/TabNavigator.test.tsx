// The native slim-bar favorite (#881): TabNavigator supplies the
// DS contextual header's favorite action only on a RecipeDetail
// drill, wired to the viewer's saved list through the discovery
// API — mirroring the web shell's AppShell.favorite.test.tsx. The
// screens are stubbed and AppShellPage is stubbed at the
// @eciperay/client layer to surface the header data the host
// supplies (the real DS rendering of the bar is covered in the
// design-system repo); the navigator itself is mounted exactly as
// the root navigator mounts it, so the shell derivation runs on
// real navigation state.
import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {act, fireEvent, waitFor} from '@testing-library/react-native';
import React from 'react';
import {Text} from 'react-native';

import {renderWithProviders} from '../__tests__/testUtils';
import {eciperay} from '../lib/api';

import {TabNavigator} from './TabNavigator';
import type {RootStackParamList} from './types';

jest.mock('../lib/api');

const mockUseAuth = jest.fn(
  (): {session: {user: {id: string}} | null; isLoading: boolean} => ({
    session: {user: {id: 'user-1'}},
    isLoading: false,
  }),
);

jest.mock('@eciperay/client', () => {
  const actual = jest.requireActual('@eciperay/client');
  const ReactLocal = jest.requireActual('react');
  const {Pressable: PressableLocal, Text: TextLocal} =
    jest.requireActual('react-native');
  return {
    ...actual,
    useAuth: () => mockUseAuth(),
    useFeedbackShortcutEnabled: () => ({enabled: false}),
    AppShellPage: ({
      contextualHeader,
      children,
    }: {
      contextualHeader?: {
        favorite?: {isFavorite: boolean; onPress: () => void};
      };
      children?: React.ReactNode;
    }) =>
      ReactLocal.createElement(
        ReactLocal.Fragment,
        null,
        contextualHeader?.favorite
          ? ReactLocal.createElement(
              PressableLocal,
              {
                accessibilityLabel: contextualHeader.favorite.isFavorite
                  ? 'Remove from favorites'
                  : 'Add to favorites',
                onPress: contextualHeader.favorite.onPress,
              },
              ReactLocal.createElement(TextLocal, null, 'Favorite'),
            )
          : null,
        children,
      ),
  };
});

jest.mock('../screens/AddScreen', () => ({AddScreen: () => null}));
jest.mock('../screens/CookingModeScreen', () => ({
  CookingModeScreen: () => null,
}));
jest.mock('../screens/DiscoveryDeckScreen', () => ({
  DiscoveryDeckScreen: () => null,
}));
jest.mock('../screens/EditRecipeScreen', () => ({
  EditRecipeScreen: () => null,
}));
jest.mock('../screens/EditVersionScreen', () => ({
  EditVersionScreen: () => null,
}));
jest.mock('../screens/FeedbackScreen', () => ({FeedbackScreen: () => null}));
jest.mock('../screens/GenerateAiScreen', () => ({
  GenerateAiScreen: () => null,
}));
jest.mock('../screens/HomeScreen', () => ({HomeScreen: () => null}));
jest.mock('../screens/ImportImageScreen', () => ({
  ImportImageScreen: () => null,
}));
jest.mock('../screens/ImportReviewScreen', () => ({
  ImportReviewScreen: () => null,
}));
jest.mock('../screens/ImportTextScreen', () => ({
  ImportTextScreen: () => null,
}));
jest.mock('../screens/ImportUrlScreen', () => ({ImportUrlScreen: () => null}));
jest.mock('../screens/ManualEntryScreen', () => ({
  ManualEntryScreen: () => null,
}));
jest.mock('../screens/MealCookingModeScreen', () => ({
  MealCookingModeScreen: () => null,
}));
jest.mock('../screens/MealDetailScreen', () => ({
  MealDetailScreen: () => null,
}));
jest.mock('../screens/MealEditScreen', () => ({MealEditScreen: () => null}));
jest.mock('../screens/MealPlanDetailScreen', () => ({
  MealPlanDetailScreen: () => null,
}));
jest.mock('../screens/MealPlanEditScreen', () => ({
  MealPlanEditScreen: () => null,
}));
jest.mock('../screens/MealsHubScreen', () => ({MealsHubScreen: () => null}));
jest.mock('../screens/ProfileScreen', () => ({ProfileScreen: () => null}));
jest.mock('../screens/ShoppingListScreen', () => ({
  ShoppingListScreen: () => null,
}));
jest.mock('../screens/RecipeDetailScreen', () => ({
  RecipeDetailScreen: () => null,
}));
jest.mock('../screens/RecipesScreen', () => ({RecipesScreen: () => null}));
jest.mock('../screens/SharedWithMeScreen', () => ({
  SharedWithMeScreen: () => null,
}));
jest.mock('../screens/AdminUsersScreen', () => ({
  AdminUsersScreen: () => null,
}));
jest.mock('../screens/TagsScreen', () => ({TagsScreen: () => null}));
jest.mock('../screens/TweakAiScreen', () => ({TweakAiScreen: () => null}));

const Stack = createNativeStackNavigator<RootStackParamList>();

const AuthStub = () => <Text>Sign in stub</Text>;

const mockListSaved = eciperay.discovery.listSaved as jest.Mock;
const mockSave = eciperay.discovery.save as jest.Mock;
const mockUnsave = eciperay.discovery.unsave as jest.Mock;

const renderNavigator = async () => {
  const navigationRef = createNavigationContainerRef<RootStackParamList>();
  const utils = await renderWithProviders(
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        <Stack.Screen
          name="Main"
          component={TabNavigator}
        />
        <Stack.Screen
          name="Auth"
          component={AuthStub}
        />
      </Stack.Navigator>
    </NavigationContainer>,
  );
  // The container ref throws (and console-errors, which the suite
  // fails on) until the container has finished mounting, so every
  // navigation waits for readiness first.
  await waitFor(() => {
    expect(navigationRef.isReady()).toBe(true);
  });
  const openRecipeDetail = async (recipeId: string) => {
    await act(async () => {
      navigationRef.navigate('Main', {
        screen: 'Recipes',
        params: {screen: 'RecipeDetail', params: {recipeId}},
      });
    });
  };
  return {...utils, navigationRef, openRecipeDetail};
};

describe('TabNavigator recipe detail favorite (#881)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      session: {user: {id: 'user-1'}},
      isLoading: false,
    });
    mockListSaved.mockResolvedValue([]);
    mockSave.mockResolvedValue({});
    mockUnsave.mockResolvedValue(undefined);
  });

  test('reflects the saved state from the saved list and unsaves on press', async () => {
    mockListSaved.mockResolvedValue([{recipeId: 'recipe-1'}]);
    const {getByLabelText, queryByLabelText, openRecipeDetail} =
      await renderNavigator();

    expect(queryByLabelText('Remove from favorites')).toBeNull();
    await openRecipeDetail('recipe-1');

    const button = await waitFor(() =>
      getByLabelText('Remove from favorites'),
    );
    await fireEvent.press(button);

    await waitFor(() => {
      expect(mockUnsave).toHaveBeenCalledWith('recipe-1');
    });
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('saves on press when the recipe is not yet saved', async () => {
    const {getByLabelText, openRecipeDetail} = await renderNavigator();
    await openRecipeDetail('recipe-2');

    const button = await waitFor(() => getByLabelText('Add to favorites'));
    await fireEvent.press(button);

    await waitFor(() => {
      expect(mockSave).toHaveBeenCalledWith('recipe-2');
    });
    expect(mockUnsave).not.toHaveBeenCalled();
  });

  test('sends a signed-out viewer to sign-in instead of saving', async () => {
    mockUseAuth.mockReturnValue({session: null, isLoading: false});
    const {getByLabelText, getByText, openRecipeDetail} =
      await renderNavigator();
    await openRecipeDetail('recipe-1');

    const button = await waitFor(() => getByLabelText('Add to favorites'));
    await fireEvent.press(button);

    expect(await waitFor(() => getByText('Sign in stub'))).toBeTruthy();
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockUnsave).not.toHaveBeenCalled();
    expect(mockListSaved).not.toHaveBeenCalled();
  });
});
