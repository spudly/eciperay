import type {ComponentType, ReactElement} from 'react';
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
import {RouteErrorPage} from '../pages/RouteErrorPage.js';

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

// Route-level code splitting (#1325): every page component loads
// through the router's route-level lazy() so the production build
// emits one chunk per route and the initial load ships only the
// shell + the current route's code. The loaders stay static: they
// live in their own loader modules (not the page modules), are
// small, and the static handler must be able to run them before it
// knows the page. The shell, guards, and error page stay static
// too — every route renders inside them, so splitting them out
// would save nothing and the error page must be available even
// when a route chunk fails to load.
//
// SSR/hydration: createStaticHandler resolves a matched route's
// lazy() during query(), so the server render includes the page;
// the client entry waits for the browser router to finish its
// initial lazy resolution before hydrating (see main.tsx), so the
// client's first render is the same page the server rendered —
// no fallback-first render, no hydration mismatch (#418 class).
const lazyPage =
  (
    load: () => Promise<Record<string, ComponentType | undefined>>,
    exportName: string,
  ): NonNullable<RouteObject['lazy']> =>
  async () => {
    const pageModule = await load();
    const Component = pageModule[exportName];
    if (!Component) {
      throw new Error(`Route page module is missing export ${exportName}`);
    }
    return {Component};
  };

const lazyCookPage =
  (
    load: () => Promise<Record<string, ComponentType | undefined>>,
    exportName: string,
  ): NonNullable<RouteObject['lazy']> =>
  async () => {
    const pageModule = await load();
    const Page = pageModule[exportName];
    if (!Page) {
      throw new Error(`Route page module is missing export ${exportName}`);
    }
    const CookRoute = (): ReactElement => (
      <>
        <AuthenticatedPageHead />
        <Page />
      </>
    );
    return {Component: CookRoute};
  };

// The signed-in routes' loaders (#984 R3/R4) supply the server
// render's data and answer a session-less server request with the
// handler's login redirect; in the browser they are no-ops and the
// pages fetch as before.
const authenticatedAppRoutes = [
  {path: '/meals', lazy: lazyPage(() => import('../pages/MealsHubPage.js'), 'MealsHubPage'), loader: mealsHubSsrLoader},
  {path: '/meals/new', lazy: lazyPage(() => import('../pages/MealEditPage.js'), 'MealEditPage'), loader: shellOnlySsrLoader},
  {
    path: '/meals/:mealId',
    lazy: lazyPage(() => import('../pages/MealDetailPage.js'), 'MealDetailPage'),
    loader: mealDetailSsrLoader,
  },
  {
    path: '/meals/:mealId/edit',
    lazy: lazyPage(() => import('../pages/MealEditPage.js'), 'MealEditPage'),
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
    lazy: lazyPage(() => import('../pages/MealPlanEditPage.js'), 'MealPlanEditPage'),
    loader: mealPlanEditSsrLoader,
  },
  {
    path: '/meal-plans/:planId',
    lazy: lazyPage(() => import('../pages/MealPlanDetailPage.js'), 'MealPlanDetailPage'),
    loader: mealPlanDetailSsrLoader,
  },
  {
    path: '/meal-plans/:planId/edit',
    lazy: lazyPage(() => import('../pages/MealPlanEditPage.js'), 'MealPlanEditPage'),
    loader: mealPlanEditSsrLoader,
  },
  {
    path: '/meal-plans/:planId/shopping-list',
    lazy: lazyPage(() => import('../pages/ShoppingListPage.js'), 'ShoppingListPage'),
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
    lazy: lazyPage(() => import('../pages/EditRecipePage.js'), 'EditRecipePage'),
    loader: recipeEditSsrLoader,
  },
  {
    path: '/recipes/:recipeId/versions/:versionId/edit',
    lazy: lazyPage(() => import('../pages/EditVersionPage.js'), 'EditVersionPage'),
    loader: versionEditSsrLoader,
  },
  {
    path: '/recipes/:recipeId/tweak-ai',
    lazy: lazyPage(() => import('../pages/TweakAiPage.js'), 'TweakAiPage'),
    loader: shellOnlySsrLoader,
  },
  {path: '/add', lazy: lazyPage(() => import('../pages/AddPage.js'), 'AddPage'), loader: shellOnlySsrLoader},
  {
    path: '/add/manual',
    lazy: lazyPage(() => import('../pages/ManualEntryPage.js'), 'ManualEntryPage'),
    loader: shellOnlySsrLoader,
  },
  {path: '/add/url', lazy: lazyPage(() => import('../pages/ImportUrlPage.js'), 'ImportUrlPage'), loader: shellOnlySsrLoader},
  {
    path: '/add/image',
    lazy: lazyPage(() => import('../pages/ImportImagePage.js'), 'ImportImagePage'),
    loader: shellOnlySsrLoader,
  },
  {path: '/add/text', lazy: lazyPage(() => import('../pages/ImportTextPage.js'), 'ImportTextPage'), loader: shellOnlySsrLoader},
  {path: '/add/ai', lazy: lazyPage(() => import('../pages/GenerateAiPage.js'), 'GenerateAiPage'), loader: shellOnlySsrLoader},
  {
    path: '/import/review/:recipeId',
    lazy: lazyPage(() => import('../pages/ImportReviewPage.js'), 'ImportReviewPage'),
    loader: importReviewSsrLoader,
  },
  {path: '/profile', lazy: lazyPage(() => import('../pages/ProfilePage.js'), 'ProfilePage'), loader: profileSsrLoader},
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
    lazy: lazyCookPage(
      () => import('../pages/CookingModeHost.js'),
      'CookingModeHost',
    ),
    loader: shellOnlySsrLoader,
  },
  {
    path: '/meals/:mealId/cook',
    lazy: lazyCookPage(
      () => import('../pages/MealCookingModePage.js'),
      'MealCookingModePage',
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
      {path: '/admin', lazy: lazyPage(() => import('../pages/AdminPage.js'), 'AdminPage'), loader: adminLandingSsrLoader},
      {path: '/tags', lazy: lazyPage(() => import('../pages/TagsPage.js'), 'TagsPage'), loader: tagsSsrLoader},
      {
        path: '/admin/data-quality',
        lazy: lazyPage(() => import('../pages/AdminDataQualityHost.js'), 'AdminDataQualityHost'),
        loader: adminDataQualitySsrLoader,
      },
      {
        path: '/admin/users',
        lazy: lazyPage(() => import('../pages/AdminUsersHost.js'), 'AdminUsersHost'),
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
      {path: '/login', lazy: lazyPage(() => import('../pages/auth/LoginPage.js'), 'LoginPage')},
      {path: '/signup', lazy: lazyPage(() => import('../pages/auth/SignupPage.js'), 'SignupPage')},
      {path: '/forgot-password', lazy: lazyPage(() => import('../pages/auth/ForgotPasswordPage.js'), 'ForgotPasswordPage')},
      {path: '/reset-password', lazy: lazyPage(() => import('../pages/auth/ResetPasswordPage.js'), 'ResetPasswordPage')},
      {path: '/pay', lazy: lazyPage(() => import('../pages/PayPage.js'), 'PayPage')},
      {path: '/privacy', lazy: lazyPage(() => import('../pages/PrivacyPolicyPage.js'), 'PrivacyPolicyPage')},
      {path: '/privacy/consent', lazy: lazyPage(() => import('../pages/ConsentPreferencesHost.js'), 'ConsentPreferencesHost')},
      {path: '/terms', lazy: lazyPage(() => import('../pages/TermsOfServicePage.js'), 'TermsOfServicePage')},
      // The ONE recipe route (#984 fix round): the canonical
      // permalink renders the unified recipe page host (#649) for
      // every viewer; the slug is optional so the bare-ID form is
      // the same route, not a second one. The app path below only
      // redirects here — it never renders the page.
      {
        path: '/recipe/:id/:slug?',
        lazy: lazyPage(() => import('../pages/RecipeDetailPage.js'), 'RecipeDetailPage'),
        // The loader supplies the server render's data and its
        // canonical redirect/status (#984); in the browser it is a
        // no-op and the page fetches as before.
        loader: recipeSsrLoader,
      },
      {path: '/recipes/:recipeId/:slug?', loader: redirectAppRecipe},
      {
        path: '/recipes',
        lazy: lazyPage(() => import('../components/RecipesRoute.js'), 'RecipesRoute'),
        // The loader supplies the server render's browse data
        // (#984 R2); in the browser it is a no-op and the page
        // fetches as before.
        loader: recipesSsrLoader,
      },
      {
        path: '/',
        lazy: lazyPage(() => import('../pages/HomeEntry.js'), 'HomeEntry'),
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
  // The static router must be built from the handler's dataRoutes,
  // not the raw routes: query() resolves a matched route's lazy()
  // onto the handler's own converted route objects, so a router
  // rebuilt from `routes` would see the page routes still
  // unresolved (no Component/element) and render an empty outlet —
  // the SSR document would carry no page and no <title>, and the
  // client would then hydrate against a different tree (#418).
  createStaticRouter(staticHandler.dataRoutes, context);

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
