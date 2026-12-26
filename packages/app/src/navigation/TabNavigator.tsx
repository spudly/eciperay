/* eslint-disable max-lines -- tab navigator registers multiple nested stacks */
import {useMemo, useState} from 'react';

import {
  AppShellPage,
  queryKeys,
  useAuth,
  useFeedbackShortcutEnabled,
  type AppShellPageTabBar,
} from '@eciperay/client';
import {
  CommonActions,
  useNavigation,
  useNavigationState,
} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
} from '@react-navigation/native-stack';
import {useQuery} from '@tanstack/react-query';

import {AddScreen} from '../screens/AddScreen';
import {CookingModeScreen} from '../screens/CookingModeScreen';
import {DiscoveryDeckScreen} from '../screens/DiscoveryDeckScreen';
import {EditRecipeScreen} from '../screens/EditRecipeScreen';
import {EditVersionScreen} from '../screens/EditVersionScreen';
import {FeedbackScreen} from '../screens/FeedbackScreen';
import {GenerateAiScreen} from '../screens/GenerateAiScreen';
import {HomeScreen} from '../screens/HomeScreen';
import {ImportImageScreen} from '../screens/ImportImageScreen';
import {ImportReviewScreen} from '../screens/ImportReviewScreen';
import {ImportTextScreen} from '../screens/ImportTextScreen';
import {ImportUrlScreen} from '../screens/ImportUrlScreen';
import {ManualEntryScreen} from '../screens/ManualEntryScreen';
import {MealCookingModeScreen} from '../screens/MealCookingModeScreen';
import {MealDetailScreen} from '../screens/MealDetailScreen';
import {MealEditScreen} from '../screens/MealEditScreen';
import {MealPlanDetailScreen} from '../screens/MealPlanDetailScreen';
import {MealPlanEditScreen} from '../screens/MealPlanEditScreen';
import {MealsHubScreen} from '../screens/MealsHubScreen';
import {ProfileScreen} from '../screens/ProfileScreen';
import {ShoppingListScreen} from '../screens/ShoppingListScreen';
import {RecipeDetailScreen} from '../screens/RecipeDetailScreen';
import {RecipesScreen} from '../screens/RecipesScreen';
import {SharedWithMeScreen} from '../screens/SharedWithMeScreen';
import {AdminUsersScreen} from '../screens/AdminUsersScreen';
import {TagsScreen} from '../screens/TagsScreen';
import {TweakAiScreen} from '../screens/TweakAiScreen';
import {eciperay} from '../lib/api';
import {POSTHOG_KEY} from '../lib/env';

import {deriveShellSurface, shellTabs, type ShellTabState} from './navShell';
import {
  RootHeaderContext,
  type RootHeaderContextValue,
  type RootHeaderRegistration,
} from './rootHeader';
import {useRecipeDetailFavorite} from './useRecipeDetailFavorite';
import type {
  AddStackParamList,
  MealsStackParamList,
  ProfileStackParamList,
  RecipesStackParamList,
  RootStackParamList,
  RootTabParamList,
} from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();
const RecipesStack = createNativeStackNavigator<RecipesStackParamList>();
const MealsStack = createNativeStackNavigator<MealsStackParamList>();
const AddStack = createNativeStackNavigator<AddStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

// Every stack's library header is hidden (#1057): drill surfaces
// take the DS contextual header from the shell (back + title as
// data, see TabNavigator below), never a per-screen library title.
// Tab roots take the shell's root header the same way (DS #1311):
// RecipesList registers its header — title, the browse's expanding
// search field, and the discovery-deck toggle — as data with the
// TabNavigator (see rootHeader.tsx), and the shell renders the DS
// RootHeaderBar for it, so no library header shows on any surface.
const RecipesStackNavigator = () => (
  <RecipesStack.Navigator screenOptions={{headerShown: false}}>
    <RecipesStack.Screen
      name="RecipesList"
      component={RecipesScreen}
    />
    <RecipesStack.Screen
      name="SharedWithMe"
      component={SharedWithMeScreen}
    />
    <RecipesStack.Screen
      name="RecipeDetail"
      component={RecipeDetailScreen}
    />
    <RecipesStack.Screen
      name="CookingMode"
      component={CookingModeScreen}
      options={{presentation: 'fullScreenModal'}}
    />
    <RecipesStack.Screen
      name="DiscoveryDeck"
      component={DiscoveryDeckScreen}
      options={{presentation: 'fullScreenModal'}}
    />
    <RecipesStack.Screen
      name="EditRecipe"
      component={EditRecipeScreen}
    />
    <RecipesStack.Screen
      name="TweakAi"
      component={TweakAiScreen}
    />
    <RecipesStack.Screen
      name="EditVersion"
      component={EditVersionScreen}
    />
  </RecipesStack.Navigator>
);

const MealsStackNavigator = () => (
  <MealsStack.Navigator screenOptions={{headerShown: false}}>
    <MealsStack.Screen
      name="MealsHub"
      component={MealsHubScreen}
    />
    <MealsStack.Screen
      name="MealDetail"
      component={MealDetailScreen}
    />
    <MealsStack.Screen
      name="MealEdit"
      component={MealEditScreen}
    />
    <MealsStack.Screen
      name="MealCookingMode"
      component={MealCookingModeScreen}
      options={{presentation: 'fullScreenModal'}}
    />
    <MealsStack.Screen
      name="MealPlanDetail"
      component={MealPlanDetailScreen}
    />
    <MealsStack.Screen
      name="MealPlanEdit"
      component={MealPlanEditScreen}
    />
    <MealsStack.Screen
      name="ShoppingList"
      component={ShoppingListScreen}
    />
  </MealsStack.Navigator>
);

const AddStackNavigator = () => (
  <AddStack.Navigator screenOptions={{headerShown: false}}>
    <AddStack.Screen
      name="AddScreen"
      component={AddScreen}
    />
    <AddStack.Screen
      name="ManualEntry"
      component={ManualEntryScreen}
    />
    <AddStack.Screen
      name="ImportUrl"
      component={ImportUrlScreen}
    />
    <AddStack.Screen
      name="ImportImage"
      component={ImportImageScreen}
    />
    <AddStack.Screen
      name="ImportText"
      component={ImportTextScreen}
    />
    <AddStack.Screen
      name="GenerateAi"
      component={GenerateAiScreen}
    />
    <AddStack.Screen
      name="ImportReview"
      component={ImportReviewScreen}
    />
  </AddStack.Navigator>
);

const ProfileStackNavigator = () => {
  // Tag management is admin-only (#621): the Tags screen is not even
  // registered for non-admins (server-computed isAdmin from /auth/me),
  // so the route is unreachable for them.
  const {session} = useAuth();
  const {data: me} = useQuery({
    queryKey: queryKeys.currentUser(session?.user?.id ?? 'anonymous'),
    queryFn: () => eciperay.auth.me(),
  });
  return (
    <ProfileStack.Navigator screenOptions={{headerShown: false}}>
      <ProfileStack.Screen
        name="ProfileHome"
        component={ProfileScreen}
      />
      {me?.isAdmin ? (
        <ProfileStack.Screen
          name="Tags"
          component={TagsScreen}
        />
      ) : null}
      {me?.isAdmin ? (
        <ProfileStack.Screen
          name="AdminUsers"
          component={AdminUsersScreen}
        />
      ) : null}
    </ProfileStack.Navigator>
  );
};

// The tab navigator renders INSIDE AppShellPage (#1057, the #933
// pattern promoted to the shared model by design-system #1178):
// react-navigation's own tab bar is suppressed (tabBar renders
// nothing) and the DS shell renders the one bottom bar from the
// sections-as-data contract in navShell.ts — the shell owns the
// bar's placement, glyphs (from each tab's `type`), and theme ink,
// while the host owns routing: the active tab derives from the
// live navigation state, and selection navigates. Drill surfaces
// surface their contextual header (back + title as data) through
// the same shell, and immersive surfaces (cook mode, the deck)
// render through the shell's immersive presentation — no tab
// selected, no tab bar — exiting through their own host callbacks.
// The shell's content key is fixed so switching presentations
// never remounts the navigator (its state lives in the container,
// but its screens' local state does not survive a remount).
export const TabNavigator = () => {
  const {enabled: feedbackShortcutEnabled} = useFeedbackShortcutEnabled();
  const showFeedbackTab = feedbackShortcutEnabled && POSTHOG_KEY.length > 0;
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList, 'Main'>>();
  const tabState = useNavigationState(state => {
    const mainRoute = state.routes.find(route => route.name === 'Main');
    return mainRoute?.state as ShellTabState | undefined;
  });
  const surface = deriveShellSurface(tabState);
  const tabs = shellTabs(showFeedbackTab);

  // Tab-root headers (#1311): a tab root screen registers its
  // header as data (RecipesList: title + expanding search + deck
  // toggle); the shell renders it through its root-header slot
  // only while that tab's root is the active surface — a drill
  // above the root keeps the root screen mounted, so its
  // registration must not leak onto the drill's contextual header.
  const [rootHeaderRegistration, setRootHeaderRegistration] =
    useState<RootHeaderRegistration | null>(null);
  const rootHeaderContext = useMemo<RootHeaderContextValue>(
    () => ({registerRootHeader: setRootHeaderRegistration}),
    [],
  );
  const rootHeader =
    rootHeaderRegistration &&
    surface.presentation === 'standard' &&
    surface.rootRouteName !== null &&
    rootHeaderRegistration.tabId === surface.activeTabId
      ? rootHeaderRegistration.header
      : undefined;

  // Recipe detail slim-bar favorite (#881): on a RecipeDetail
  // drill the contextual header carries a favorite action for
  // THAT recipe — the saved-state plumbing lives in
  // useRecipeDetailFavorite; a signed-out viewer's press goes to
  // the sign-in stack instead of saving.
  const detailRecipeId = surface.detailRecipeId;
  const favorite = useRecipeDetailFavorite(detailRecipeId, () => {
    navigation.dispatch(
      CommonActions.navigate({name: 'Auth', params: {screen: 'SignIn'}}),
    );
  });

  const onTabSelect = (tabId: string) => {
    navigation.dispatch(
      CommonActions.navigate({name: 'Main', params: {screen: tabId}}),
    );
  };
  // The contextual header's back control: navigate to the route
  // below the drill surface in its stack — navigating to an
  // existing stack route pops back to it, keeping its params.
  const onDrillBack = () => {
    if (!surface.activeTabId || !surface.backRouteName) {
      return;
    }
    navigation.dispatch(
      CommonActions.navigate({
        name: 'Main',
        params: {
          screen: surface.activeTabId,
          params: {screen: surface.backRouteName},
        },
      }),
    );
  };

  const navigator = (
    <Tab.Navigator
      screenOptions={{headerShown: false}}
      tabBar={() => null}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
      />
      <Tab.Screen
        name="Recipes"
        component={RecipesStackNavigator}
      />
      <Tab.Screen
        name="Meals"
        component={MealsStackNavigator}
      />
      <Tab.Screen
        name="Add"
        component={AddStackNavigator}
      />
      {showFeedbackTab ? (
        <Tab.Screen
          name="Feedback"
          component={FeedbackScreen}
        />
      ) : null}
      <Tab.Screen
        name="Profile"
        component={ProfileStackNavigator}
      />
    </Tab.Navigator>
  );

  const tabBar: AppShellPageTabBar =
    surface.presentation === 'immersive'
      ? {
          tabs,
          activeTabId: null,
          onTabSelect,
          label: 'Eciperay sections',
          presentation: 'immersive',
          immersiveContent: navigator,
        }
      : {
          tabs,
          activeTabId: surface.activeTabId,
          onTabSelect,
          label: 'Eciperay sections',
        };

  return (
    <RootHeaderContext.Provider value={rootHeaderContext}>
    <AppShellPage
      tabBar={tabBar}
      rootHeader={rootHeader}
      contextualHeader={
        surface.drillTitle
          ? {
              title: surface.drillTitle,
              back: {onPress: onDrillBack},
              // The favorite action rides only on RecipeDetail
              // (#881): other drills keep their in-page actions,
              // per the navShell contract note.
              ...(detailRecipeId
                ? {
                    favorite: {
                      isFavorite: favorite.isFavorite,
                      onPress: favorite.onPress,
                    },
                  }
                : null),
            }
          : undefined
      }
      contentKey="tabs"
    >
      {navigator}
    </AppShellPage>
    </RootHeaderContext.Provider>
  );
};
