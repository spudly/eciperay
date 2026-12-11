// Central param list types for all navigators.
// Each screen's component should use NativeStackScreenProps<ParamList, ScreenName>
// or BottomTabScreenProps<ParamList, ScreenName> for its route/navigation props.

import type {NavigatorScreenParams} from '@react-navigation/native';

export type RecipesStackParamList = {
  RecipesList: undefined;
  SharedWithMe: undefined;
  RecipeDetail: {recipeId: string; slug?: string; versionId?: string};
  CookingMode: {recipeId: string; versionId?: string; servings?: number};
  DiscoveryDeck: undefined;
  EditRecipe: {recipeId: string};
  TweakAi: {recipeId: string};
  EditVersion: {recipeId: string; versionId: string};
};

export type AddStackParamList = {
  AddScreen: undefined;
  ManualEntry: undefined;
  // Import screens take optional params only from the share-intent
  // router (#749): plain navigation from AddScreen passes none.
  ImportUrl: {sharedUrl?: string} | undefined;
  ImportImage: {sharedImagePaths?: string[]} | undefined;
  ImportText: {sharedText?: string} | undefined;
  GenerateAi: undefined;
  ImportReview: {recipeId: string};
};

export type ProfileStackParamList = {
  ProfileHome: undefined;
  Tags: undefined;
  AdminUsers: undefined;
};

export type MealsStackParamList = {
  MealsHub: undefined;
  MealDetail: {mealId: string};
  MealEdit: {mealId?: string};
  MealCookingMode: {mealId: string};
  MealPlanDetail: {planId: string};
  MealPlanEdit: {planId?: string};
  ShoppingList: {planId: string};
};

export type RootTabParamList = {
  Home: undefined;
  Recipes: NavigatorScreenParams<RecipesStackParamList>;
  Meals: NavigatorScreenParams<MealsStackParamList>;
  Add: NavigatorScreenParams<AddStackParamList>;
  Profile: NavigatorScreenParams<ProfileStackParamList>;
  Feedback: undefined;
};

export type AuthStackParamList = {
  SignIn: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<RootTabParamList>;
  Auth: NavigatorScreenParams<AuthStackParamList>;
  ResetPassword: undefined;
};
