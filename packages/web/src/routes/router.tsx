import {
  createBrowserRouter,
  Navigate,
  type RouteObject,
} from 'react-router-dom';

import {AdminGuard} from '../components/AdminGuard.js';
import {AppShell} from '../components/AppShell.js';
import {AuthGuard} from '../components/AuthGuard.js';
import {RootLayout} from '../components/RootLayout.js';
import {AddPage} from '../pages/AddPage.js';
import {CookingModeHost} from '../pages/CookingModeHost.js';
import {EditRecipePage} from '../pages/EditRecipePage.js';
import {EditVersionPage} from '../pages/EditVersionPage.js';
import {TweakAiPage} from '../pages/TweakAiPage.js';
import {RecipesRoute} from '../components/RecipesRoute.js';
import {ForgotPasswordPage} from '../pages/auth/ForgotPasswordPage.js';
import {GenerateAiPage} from '../pages/GenerateAiPage.js';
import {HomeEntry} from '../pages/HomeEntry.js';
import {ImportImagePage} from '../pages/ImportImagePage.js';
import {ImportReviewPage} from '../pages/ImportReviewPage.js';
import {ImportTextPage} from '../pages/ImportTextPage.js';
import {ImportUrlPage} from '../pages/ImportUrlPage.js';
import {LoginPage} from '../pages/auth/LoginPage.js';
import {ManualEntryPage} from '../pages/ManualEntryPage.js';
import {ConsentPreferencesHost} from '../pages/ConsentPreferencesHost.js';
import {PrivacyPolicyPage} from '../pages/PrivacyPolicyPage.js';
import {ProfilePage} from '../pages/ProfilePage.js';
import {RecipeDetailPage} from '../pages/RecipeDetailPage.js';
import {RouteErrorPage} from '../pages/RouteErrorPage.js';
import {ResetPasswordPage} from '../pages/auth/ResetPasswordPage.js';
import {SignupPage} from '../pages/auth/SignupPage.js';
import {MealCookingModePage} from '../pages/MealCookingModePage.js';
import {MealDetailPage} from '../pages/MealDetailPage.js';
import {MealEditPage} from '../pages/MealEditPage.js';
import {MealPlanDetailPage} from '../pages/MealPlanDetailPage.js';
import {MealPlanEditPage} from '../pages/MealPlanEditPage.js';
import {PayPage} from '../pages/PayPage.js';
import {MealsHubPage} from '../pages/MealsHubPage.js';
import {ShoppingListPage} from '../pages/ShoppingListPage.js';
import {AdminDataQualityHost} from '../pages/AdminDataQualityHost.js';
import {AdminUsersHost} from '../pages/AdminUsersHost.js';
import {AdminPage} from '../pages/AdminPage.js';
import {TagsPage} from '../pages/TagsPage.js';
import {TermsOfServicePage} from '../pages/TermsOfServicePage.js';

const authenticatedAppRoutes = [
  {path: '/meals', element: <MealsHubPage />},
  {path: '/meals/new', element: <MealEditPage />},
  {path: '/meals/:mealId', element: <MealDetailPage />},
  {path: '/meals/:mealId/edit', element: <MealEditPage />},
  {
    path: '/meal-plans',
    element: (
      <Navigate
        to="/meals?tab=plans"
        replace
      />
    ),
  },
  {path: '/meal-plans/new', element: <MealPlanEditPage />},
  {path: '/meal-plans/:planId', element: <MealPlanDetailPage />},
  {path: '/meal-plans/:planId/edit', element: <MealPlanEditPage />},
  {path: '/meal-plans/:planId/shopping-list', element: <ShoppingListPage />},
  // Shared-with-me lives on the unified Recipes browse now (#409);
  // the old route redirects so existing links and bookmarks land there.
  {
    path: '/shared-with-me',
    element: (
      <Navigate
        replace
        to="/recipes"
      />
    ),
  },
  {path: '/recipes/:recipeId', element: <RecipeDetailPage />},
  // The canonical slugged detail route (#419): the bare route above
  // stays so existing links resolve, and the page canonicalizes it to
  // this form once the recipe loads. Static subroutes (edit, cook,
  // tweak-ai) outrank the :slug segment in route matching, so
  // buildRecipePath disambiguates a slug equal to one of them
  // (cook → cook-recipe) — canonical detail paths never collide with
  // the action routes below.
  {path: '/recipes/:recipeId/:slug', element: <RecipeDetailPage />},
  {path: '/recipes/:recipeId/edit', element: <EditRecipePage />},
  {
    path: '/recipes/:recipeId/versions/:versionId/edit',
    element: <EditVersionPage />,
  },
  {path: '/recipes/:recipeId/tweak-ai', element: <TweakAiPage />},
  {path: '/add', element: <AddPage />},
  {path: '/add/manual', element: <ManualEntryPage />},
  {path: '/add/url', element: <ImportUrlPage />},
  {path: '/add/image', element: <ImportImagePage />},
  {path: '/add/text', element: <ImportTextPage />},
  {path: '/add/ai', element: <GenerateAiPage />},
  {path: '/import/review/:recipeId', element: <ImportReviewPage />},
  {path: '/profile', element: <ProfilePage />},
];

// Cook mode takes over the full screen (#950): both cook routes sit
// under AuthGuard but OUTSIDE the AppShell branch, so they render
// directly under RootLayout with no app-shell header/nav/footer and
// can fill the viewport. Their in-page Done / cook-log / back
// navigation is self-contained and does not depend on the shell.
const cookRoutes = [
  {path: '/recipes/:recipeId/cook', element: <CookingModeHost />},
  {path: '/meals/:mealId/cook', element: <MealCookingModePage />},
];

// The admin section is admin-only (#621, #842): the landing page,
// tag management, and the data-quality queue all sit behind
// AdminGuard, which redirects non-admins to /recipes.
const adminRoutes = [
  {
    element: <AdminGuard />,
    children: [
      {path: '/admin', element: <AdminPage />},
      {path: '/tags', element: <TagsPage />},
      {path: '/admin/data-quality', element: <AdminDataQualityHost />},
      {path: '/admin/users', element: <AdminUsersHost />},
    ],
  },
];

// The one route tree, shared by both routers (#984 tranche T1): the
// browser router below renders it on the client, and the static
// route tree in staticRouter.tsx renders the same routes on the
// server. Defining the routes once keeps the two from drifting.
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {path: '/login', element: <LoginPage />},
      {path: '/signup', element: <SignupPage />},
      {path: '/forgot-password', element: <ForgotPasswordPage />},
      {path: '/reset-password', element: <ResetPasswordPage />},
      {path: '/pay', element: <PayPage />},
      {path: '/privacy', element: <PrivacyPolicyPage />},
      {path: '/privacy/consent', element: <ConsentPreferencesHost />},
      {path: '/terms', element: <TermsOfServicePage />},
      // The public permalink and the app detail routes below render
      // the ONE unified recipe page host (#649): viewer treatment is
      // decided inside it from auth + access, so a signed-in viewer
      // following a public link gets the signed-in treatment of the
      // same page instead of a separate public page.
      {path: '/recipe/:id/:slug', element: <RecipeDetailPage />},
      {path: '/recipes', element: <RecipesRoute />},
      {path: '/', element: <HomeEntry />},
      {
        element: <AuthGuard />,
        children: [
          {
            element: <AppShell />,
            children: [...authenticatedAppRoutes, ...adminRoutes],
          },
          ...cookRoutes,
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
