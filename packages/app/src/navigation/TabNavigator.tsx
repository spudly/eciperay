/* eslint-disable max-lines -- tab navigator registers multiple nested stacks */
import {
  queryKeys,
  useAuth,
  useFeedbackShortcutEnabled,
  type AppShellPageNavItemKind,
} from '@eciperay/client';
import {useLingui} from '@lingui/react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {eciperayTheme, NavIconView} from '@spudly/ui';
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
import {
  SharedWithMeScreen,
  sharedWithMeScreenOptions,
} from '../screens/SharedWithMeScreen';
import {AdminUsersScreen} from '../screens/AdminUsersScreen';
import {TagsScreen} from '../screens/TagsScreen';
import {TweakAiScreen} from '../screens/TweakAiScreen';
import {eciperay} from '../lib/api';
import {POSTHOG_KEY} from '../lib/env';

import type {
  AddStackParamList,
  MealsStackParamList,
  ProfileStackParamList,
  RecipesStackParamList,
  RootTabParamList,
} from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();
const RecipesStack = createNativeStackNavigator<RecipesStackParamList>();
const MealsStack = createNativeStackNavigator<MealsStackParamList>();
const AddStack = createNativeStackNavigator<AddStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

const RecipesStackNavigator = () => {
  const {i18n} = useLingui();
  return (
    <RecipesStack.Navigator>
      <RecipesStack.Screen
        name="RecipesList"
        component={RecipesScreen}
        options={{title: 'Recipes'}}
      />
      <RecipesStack.Screen
        name="SharedWithMe"
        component={SharedWithMeScreen}
        options={sharedWithMeScreenOptions(i18n)}
      />
      <RecipesStack.Screen
        name="RecipeDetail"
        component={RecipeDetailScreen}
        options={{title: ''}}
      />
      <RecipesStack.Screen
        name="CookingMode"
        component={CookingModeScreen}
        options={{headerShown: false, presentation: 'fullScreenModal'}}
      />
      <RecipesStack.Screen
        name="DiscoveryDeck"
        component={DiscoveryDeckScreen}
        options={{headerShown: false, presentation: 'fullScreenModal'}}
      />
      <RecipesStack.Screen
        name="EditRecipe"
        component={EditRecipeScreen}
        options={{title: 'Edit Recipe'}}
      />
      <RecipesStack.Screen
        name="TweakAi"
        component={TweakAiScreen}
        options={{title: 'Tweak'}}
      />
      <RecipesStack.Screen
        name="EditVersion"
        component={EditVersionScreen}
        options={{title: 'Edit Draft'}}
      />
    </RecipesStack.Navigator>
  );
};

const MealsStackNavigator = () => (
  <MealsStack.Navigator>
    <MealsStack.Screen
      name="MealsHub"
      component={MealsHubScreen}
      options={{title: 'Meals'}}
    />
    <MealsStack.Screen
      name="MealDetail"
      component={MealDetailScreen}
      options={{title: 'Meal'}}
    />
    <MealsStack.Screen
      name="MealEdit"
      component={MealEditScreen}
      options={{title: 'Edit meal'}}
    />
    <MealsStack.Screen
      name="MealCookingMode"
      component={MealCookingModeScreen}
      options={{headerShown: false, presentation: 'fullScreenModal'}}
    />
    <MealsStack.Screen
      name="MealPlanDetail"
      component={MealPlanDetailScreen}
      options={{title: 'Meal plan'}}
    />
    <MealsStack.Screen
      name="MealPlanEdit"
      component={MealPlanEditScreen}
      options={{title: 'Edit plan'}}
    />
    <MealsStack.Screen
      name="ShoppingList"
      component={ShoppingListScreen}
      options={{title: 'Shopping list'}}
    />
  </MealsStack.Navigator>
);

const AddStackNavigator = () => (
  <AddStack.Navigator>
    <AddStack.Screen
      name="AddScreen"
      component={AddScreen}
      options={{title: 'Add Recipe'}}
    />
    <AddStack.Screen
      name="ManualEntry"
      component={ManualEntryScreen}
      options={{title: 'Manual Entry'}}
    />
    <AddStack.Screen
      name="ImportUrl"
      component={ImportUrlScreen}
      options={{title: 'Import from URL'}}
    />
    <AddStack.Screen
      name="ImportImage"
      component={ImportImageScreen}
      options={{title: 'Import from Image'}}
    />
    <AddStack.Screen
      name="ImportText"
      component={ImportTextScreen}
      options={{title: 'Import from Text'}}
    />
    <AddStack.Screen
      name="GenerateAi"
      component={GenerateAiScreen}
      options={{title: 'Generate'}}
    />
    <AddStack.Screen
      name="ImportReview"
      component={ImportReviewScreen}
      options={{title: 'Review Import'}}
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
    <ProfileStack.Navigator>
      <ProfileStack.Screen
        name="ProfileHome"
        component={ProfileScreen}
        options={{title: 'Profile'}}
      />
      {me?.isAdmin ? (
        <ProfileStack.Screen
          name="Tags"
          component={TagsScreen}
          options={{title: 'Tags'}}
        />
      ) : null}
      {me?.isAdmin ? (
        <ProfileStack.Screen
          name="AdminUsers"
          component={AdminUsersScreen}
          options={{title: 'Users'}}
        />
      ) : null}
    </ProfileStack.Navigator>
  );
};

// Tint colors come from the app's Tamagui theme (Warm Harvest
// terracotta primary), not hardcoded hexes — the previous hardcoded
// indigo was a styling-migration leftover (spudly/eciperay#149).
// The theme values are read from the DS theme object the app's
// Tamagui config is built from (@eciperay/client's
// eciperayTamaguiConfig wraps eciperayTheme), instead of a direct
// tamagui useTheme import — app source must not import tamagui
// (#803, no-page-styling).
const tabNavigatorScreenOptions = {
  tabBarActiveTintColor: eciperayTheme.semantic.primary,
  tabBarInactiveTintColor: eciperayTheme.semantic.textMuted,
};

// The tab bar's icons (Stephen's direction on #891, superseding
// the label-only treatment): the tabs render the SAME icons as
// web. The host passes only each tab's semantic kind — the same
// kind the web shell passes for its nav items (AppShell) — and
// @spudly/ui's NavIconView chooses and renders the glyph for
// that kind (design-system #1093, the #880 pattern: DS surfaces
// select their own icons from semantic identity; hosts never
// pick glyphs). react-navigation supplies the tint and size for
// the tab's state, which cross as data. An explicit renderer
// per tab is also what keeps react-navigation's MissingIcon
// placeholder fallback (U+23F7, which Android's font cannot
// draw — the placeholder boxes in #887) from ever engaging.
export const tabBarIconForKind =
  (kind: AppShellPageNavItemKind) =>
  ({color, size}: {color: string; size: number}) => (
    <NavIconView kind={kind} color={color} size={size} />
  );

export const TabNavigator = () => {
  const {enabled: feedbackShortcutEnabled} = useFeedbackShortcutEnabled();
  const showFeedbackTab = feedbackShortcutEnabled && POSTHOG_KEY.length > 0;
  return (
    <Tab.Navigator screenOptions={tabNavigatorScreenOptions}>
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{tabBarIcon: tabBarIconForKind('home')}}
      />
      <Tab.Screen
        name="Recipes"
        component={RecipesStackNavigator}
        options={{
          headerShown: false,
          tabBarIcon: tabBarIconForKind('recipes'),
        }}
      />
      <Tab.Screen
        name="Meals"
        component={MealsStackNavigator}
        options={{
          headerShown: false,
          tabBarIcon: tabBarIconForKind('meals'),
        }}
      />
      <Tab.Screen
        name="Add"
        component={AddStackNavigator}
        options={{
          headerShown: false,
          tabBarIcon: tabBarIconForKind('add'),
        }}
      />
      {showFeedbackTab ? (
        <Tab.Screen
          name="Feedback"
          component={FeedbackScreen}
          options={{
            title: 'Feedback',
            tabBarIcon: tabBarIconForKind('feedback'),
          }}
        />
      ) : null}
      <Tab.Screen
        name="Profile"
        component={ProfileStackNavigator}
        options={{
          headerShown: false,
          tabBarIcon: tabBarIconForKind('profile'),
        }}
      />
    </Tab.Navigator>
  );
};
