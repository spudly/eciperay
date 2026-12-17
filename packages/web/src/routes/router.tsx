import type {ReactElement} from 'react';
import {
  createBrowserRouter,
  createStaticHandler,
  createStaticRouter,
  Navigate,
  redirect,
  StaticRouterProvider,
  type LoaderFunction,
  type RouteObject,
  type StaticHandlerContext,
} from 'react-router-dom';

import {AdminGuard} from '../components/AdminGuard.js';
import {AppShell} from '../components/AppShell.js';
import {AuthGuard} from '../components/AuthGuard.js';
import {AuthenticatedPageHead} from '../components/AuthenticatedPageHead.js';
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

import {landingSsrLoader, recipesSsrLoader} from './browseLandingLoaders.js';
import {
  adminDataQualitySsrLoader,
  adminLandingSsrLoader,
  adminUsersSsrLoader,
  importReviewSsrLoader,
  mealEditSsrLoader,
  mealPlanEditSsrLoader,
  recipeEditSsrLoader,
  shellOnlySsrLoader,
  tagsSsrLoader,
  versionEditSsrLoader,
} from './interactiveAdminLoaders.js';
import {
  mealDetailSsrLoader,
  mealPlanDetailSsrLoader,
  mealsHubSsrLoader,
  profileSsrLoader,
  shoppingListSsrLoader,
} from './mealsPlansProfileLoaders.js';
import {recipeSsrLoader} from './recipeRouteLoader.js';

// The signed-in routes' loaders (#984 R3/R4) supply the server
// render's data and answer a session-less server request with the
// handler's login redirect; in the browser they are no-ops and the
// pages fetch as before.
const authenticatedAppRoutes = [
  {path: '/meals', element: <MealsHubPage />, loader: mealsHubSsrLoader},
  {path: '/meals/new', element: <MealEditPage />, loader: shellOnlySsrLoader},
  {
    path: '/meals/:mealId',
    element: <MealDetailPage />,
    loader: mealDetailSsrLoader,
  },
  {
    path: '/meals/:mealId/edit',
    element: <MealEditPage />,
    loader: mealEditSsrLoader,
  },
  {
    path: '/meal-plans',
    element: (
      <Navigate
        to="/meals?tab=plans"
        replace
      />
    ),
  },
  {
    path: '/meal-plans/new',
    element: <MealPlanEditPage />,
    loader: mealPlanEditSsrLoader,
  },
  {
    path: '/meal-plans/:planId',
    element: <MealPlanDetailPage />,
    loader: mealPlanDetailSsrLoader,
  },
  {
    path: '/meal-plans/:planId/edit',
    element: <MealPlanEditPage />,
    loader: mealPlanEditSsrLoader,
  },
  {
    path: '/meal-plans/:planId/shopping-list',
    element: <ShoppingListPage />,
    loader: shoppingListSsrLoader,
  },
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
  {
    path: '/recipes/:recipeId/edit',
    element: <EditRecipePage />,
    loader: recipeEditSsrLoader,
  },
  {
    path: '/recipes/:recipeId/versions/:versionId/edit',
    element: <EditVersionPage />,
    loader: versionEditSsrLoader,
  },
  {
    path: '/recipes/:recipeId/tweak-ai',
    element: <TweakAiPage />,
    loader: shellOnlySsrLoader,
  },
  {path: '/add', element: <AddPage />, loader: shellOnlySsrLoader},
  {
    path: '/add/manual',
    element: <ManualEntryPage />,
    loader: shellOnlySsrLoader,
  },
  {path: '/add/url', element: <ImportUrlPage />, loader: shellOnlySsrLoader},
  {
    path: '/add/image',
    element: <ImportImagePage />,
    loader: shellOnlySsrLoader,
  },
  {path: '/add/text', element: <ImportTextPage />, loader: shellOnlySsrLoader},
  {path: '/add/ai', element: <GenerateAiPage />, loader: shellOnlySsrLoader},
  {
    path: '/import/review/:recipeId',
    element: <ImportReviewPage />,
    loader: importReviewSsrLoader,
  },
  {path: '/profile', element: <ProfilePage />, loader: profileSsrLoader},
];

// Cook mode takes over the full screen (#950): both cook routes sit
// under AuthGuard but OUTSIDE the AppShell branch, so they render
// directly under RootLayout with no app-shell header/nav/footer and
// can fill the viewport. Their in-page Done / cook-log / back
// navigation is self-contained and does not depend on the shell.
// R4 (#984): cooking mode gets shell + head only — no data prefetch
// (its queries stay client-fetched) — so each element carries the
// authenticated head the AppShell would otherwise supply, and the
// shell-only loader gives a session-less server request the
// handler's login redirect.
const cookRoutes = [
  {
    path: '/recipes/:recipeId/cook',
    element: (
      <>
        <AuthenticatedPageHead />
        <CookingModeHost />
      </>
    ),
    loader: shellOnlySsrLoader,
  },
  {
    path: '/meals/:mealId/cook',
    element: (
      <>
        <AuthenticatedPageHead />
        <MealCookingModePage />
      </>
    ),
    loader: shellOnlySsrLoader,
  },
];

// The admin section is admin-only (#621, #842): the landing page,
// tag management, and the data-quality queue all sit behind
// AdminGuard, which redirects non-admins to /recipes.
const adminRoutes = [
  {
    element: <AdminGuard />,
    children: [
      {path: '/admin', element: <AdminPage />, loader: adminLandingSsrLoader},
      {path: '/tags', element: <TagsPage />, loader: tagsSsrLoader},
      {
        path: '/admin/data-quality',
        element: <AdminDataQualityHost />,
        loader: adminDataQualitySsrLoader,
      },
      {
        path: '/admin/users',
        element: <AdminUsersHost />,
        loader: adminUsersSsrLoader,
      },
    ],
  },
];

// Redirect for the app recipe path: sends /recipes/:id[/:slug] to
// the one canonical recipe route, keeping the query string. A
// loader redirect (not a rendered <Navigate>) so the static
// handler answers it with a real redirect response on the server.
const redirectAppRecipe: LoaderFunction = ({params, request}) => {
  const {search} = new URL(request.url);
  const target = params['slug']
    ? `/recipe/${params['recipeId'] ?? ''}/${params['slug']}`
    : `/recipe/${params['recipeId'] ?? ''}`;
  return redirect(`${target}${search}`);
};

// The one route tree (#984): every page lives here once, and the
// router exported below renders it on the client and the server.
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
      // The ONE recipe route (#984 fix round): the canonical
      // permalink renders the unified recipe page host (#649) for
      // every viewer; the slug is optional so the bare-ID form is
      // the same route, not a second one. The app path below only
      // redirects here — it never renders the page.
      {
        path: '/recipe/:id/:slug?',
        element: <RecipeDetailPage />,
        // The loader supplies the server render's data and its
        // canonical redirect/status (#984); in the browser it is a
        // no-op and the page fetches as before.
        loader: recipeSsrLoader,
      },
      {path: '/recipes/:recipeId/:slug?', loader: redirectAppRecipe},
      {
        path: '/recipes',
        element: <RecipesRoute />,
        // The loader supplies the server render's browse data
        // (#984 R2); in the browser it is a no-op and the page
        // fetches as before.
        loader: recipesSsrLoader,
      },
      {
        path: '/',
        element: <HomeEntry />,
        // The loader supplies the server render's landing data
        // (#984 R2); in the browser it is a no-op and the page
        // fetches as before.
        loader: landingSsrLoader,
      },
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

export const staticHandler = createStaticHandler(routes);

export const createAppStaticRouter = (
  context: StaticHandlerContext,
): ReturnType<typeof createStaticRouter> =>
  createStaticRouter(routes, context);

export const StaticAppRouter = ({
  context,
}: {
  context: StaticHandlerContext;
}): ReactElement => (
  // hydrate={false} for the same reason as the SSR entry's provider
  // (see ssrEntry.tsx): the router hydration script renders inside
  // the tree and breaks document hydration (#418); the app's SSR
  // data travels in its own state element instead.
  <StaticRouterProvider
    hydrate={false}
    router={createAppStaticRouter(context)}
    context={context}
  />
);

// The router for how this module was loaded (#984 fix round): a
// browser router in the browser, the static handler on the server
// (a static router is created per request from a handler context —
// see createAppStaticRouter). The client entry uses `router` as the
// browser router it always runs with. `document` is the tell: the
// SSR bundle shims `window` for module-load side effects, but no
// server has a document.
export const router =
  typeof document === 'undefined'
    ? staticHandler
    : createBrowserRouter(routes);
