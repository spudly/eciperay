import {useEffect, useState, type ReactNode} from 'react';
import {
  profileAvatarName,
  queryKeys,
  recipeSearchHelp,
  useAuth,
} from '@eciperay/client';
import {
  AppShellPage,
  type AppShellPageContextualHeader,
  type AppShellPageNavItem,
} from '@spudly/ui';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';

import {eciperay} from '../lib/api.js';
import {shareRecipe} from '../lib/shareRecipe.js';
import {sharedFooter} from '../pages/legal/legalDocumentData.js';

import {AuthenticatedPageHead} from './AuthenticatedPageHead.js';
import {useFeedbackBubbleProps} from './useFeedbackBubbleProps.js';
import {useShellBannerProps} from './useShellBannerProps.js';

// The ONE app shell (#451; unified in #622 at Stephen's direction
// 2026-11-23): the design system owns the shell's design via
// AppShellPage (#437) — the host supplies only content and
// routing: the brand, the nav as data with each item's DS
// section KIND (never components; @spudly/ui 14.1.0, DS #880),
// the active item derived from the route, the header search as
// data (#542), and the one shared
// BigFooter data object every public surface passes (#425).
// This shell handles BOTH signed-in and signed-out users: a
// signed-out viewer gets the public nav plus a Sign in action,
// no /auth/me query runs, and no noindex authenticated head is
// applied — the public pages supply their own public head.
// The shell also carries the two DS-rendered banners (#665,
// DS #879): AppShellPage renders ConsentBannerView /
// InstallBannerView itself from the consentBanner / installBanner
// data props, and the host supplies only the state behind them
// (useShellBannerProps) — no local banner UI remains. On the
// recipe detail routes it likewise supplies the slim contextual
// bar as data (#818, DS #974/#1069; see recipeDetailRouteFor).
const navItems: AppShellPageNavItem[] = [
  {id: 'home', label: 'Home', href: '/', kind: 'home'},
  {id: 'recipes', label: 'Recipes', href: '/recipes', kind: 'recipes'},
  // The Meals item lands on the hub's Plans tab (#538): meal plans
  // are the primary surface, so the top bar goes straight there.
  {id: 'meals', label: 'Meals', href: '/meals?tab=plans', kind: 'meals'},
  {id: 'add', label: 'Add', href: '/add', kind: 'add'},
  {id: 'admin', label: 'Admin', href: '/admin'},
  {id: 'profile', label: 'Profile', href: '/profile', kind: 'profile'},
];

// The active nav item: exact match for Home, longest-prefix match
// otherwise — the treatment the retired host shell's NavLink
// active state gave (a recipe detail still marks Recipes current).
const activeItemIdFor = (pathname: string): string | null => {
  let best: AppShellPageNavItem | null = null;
  for (const item of navItems) {
    // An item's href may carry a query (the Meals item lands on the
    // hub's Plans tab, #538); active matching is against the path.
    const itemPath = item.href.split('?')[0];
    const matches =
      itemPath === '/'
        ? pathname === '/'
        : pathname === itemPath || pathname.startsWith(`${itemPath}/`);
    if (matches && (!best || item.href.length > best.href.length)) {
      best = item;
    }
  }
  return best?.id ?? null;
};

// The nav a signed-out viewer gets: the public destinations only
// (Home lands on the marketing page, Recipes is the public browse).
const publicNavItemIds: ReadonlySet<string> = new Set(['home', 'recipes']);

// The recipe detail routes (#818): the app routes
// `/recipes/:recipeId[/:slug]` and the public permalink
// `/recipe/:id/:slug`. On these routes the shell supplies the DS
// slim contextual bar as data (DS #974) alongside its standard
// header data — which header actually renders is the DS's
// viewport decision (DS #1069: slim on native and mobile web,
// the standard header on desktop web), never host viewport code.
// The detail route's action subroutes (edit, cook, tweak-ai,
// versions) are NOT detail routes: they keep the full header.
const recipeDetailReservedSegments: ReadonlySet<string> = new Set([
  'edit',
  'cook',
  'tweak-ai',
]);

export type RecipeDetailRoute = {recipeId: string; slug?: string};

export const recipeDetailRouteFor = (
  pathname: string,
): RecipeDetailRoute | null => {
  const segments = pathname.split('/').filter(Boolean);
  if (segments[0] === 'recipes') {
    if (segments.length === 2 && segments[1]) {
      return {recipeId: segments[1]};
    }
    if (
      segments.length === 3 &&
      segments[1] &&
      segments[2] &&
      !recipeDetailReservedSegments.has(segments[2])
    ) {
      return {recipeId: segments[1], slug: segments[2]};
    }
    return null;
  }
  if (segments[0] === 'recipe' && segments.length === 3 && segments[1]) {
    return {recipeId: segments[1], slug: segments[2]};
  }
  return null;
};

// The slim bar's favorite button stays hidden until saved recipes
// ship (#818, Stephen 2026-12-05): the favorite state and toggle
// wiring below are fully plumbed through the contextual header,
// and #881 enables the button by flipping this gate when the
// saved-recipes work in #794 lands.
const recipeDetailFavoriteEnabled: boolean = false;

type AppShellProps = {children?: ReactNode};

// As the authenticated layout route the shell renders the router
// Outlet; HomeEntry (the `/` route, which sits outside the auth
// layout) passes its signed-in home page as children instead, and
// RecipesRoute renders the unified browse inside it for both
// signed-in and signed-out viewers.
export const AppShell = ({children}: AppShellProps) => {
  // The admin section is admin-only (#621, #842): the Admin nav
  // entry — the way into the admin landing page — is only offered
  // to admins (server-computed isAdmin from /auth/me). While the
  // profile loads the entry stays hidden rather than flashing an
  // admin surface at non-admins.
  const {session} = useAuth();
  const isSignedIn = session !== null && session !== undefined;
  const {
    data: me,
    isError: meLoadFailed,
    refetch: refetchMe,
  } = useQuery({
    // Account-scoped key (#650 review): a shared QueryClient outlives
    // an account switch, so an unscoped key could render the previous
    // account's isAdmin.
    queryKey: queryKeys.currentUser(session?.user?.id ?? 'anonymous'),
    queryFn: () => eciperay.auth.me(),
    // Signed-out viewers have no account to load: never fire the
    // /auth/me query for them (#622 shell unification).
    enabled: isSignedIn,
  });
  // The profile item's avatar (#941): the DS Avatar derives its
  // initials from the item's avatarName, falling back to the label
  // "Profile" ("PR") when the host supplies none — so pass the
  // signed-in user's own name from /auth/me (display name, else a
  // name derived from their email; see profileAvatarName).
  const avatarName = profileAvatarName(me);
  const visibleNavItems = (
    !isSignedIn
      ? navItems.filter(item => publicNavItemIds.has(item.id))
      : me?.isAdmin
        ? navItems
        : navItems.filter(item => item.id !== 'admin')
  ).map(item =>
    item.id === 'profile' && avatarName ? {...item, avatarName} : item,
  );
  const {consentBanner, installBanner} = useShellBannerProps();
  const feedbackBubble = useFeedbackBubbleProps();
  const {pathname} = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryParam = searchParams.get('q') ?? '';

  // Recipe detail slim bar (#818): on a detail route the shell
  // supplies the contextual header below; every other route passes
  // none and renders exactly as before.
  const detailRoute = recipeDetailRouteFor(pathname);
  const incomingShareToken = searchParams.get('t') ?? undefined;
  const queryClient = useQueryClient();
  // Favorite plumbing (#818; button hidden until #881): the viewer's
  // saved list decides the favorite state for this recipe, and the
  // toggle saves/unsaves through the discovery API (#794), keeping
  // the saved-recipes cache the browse reads in step. Signed-out
  // viewers have no saves, so the query stays off for them.
  const {data: savedRecipes} = useQuery({
    queryKey: queryKeys.savedRecipes(session?.user?.id ?? 'anonymous'),
    queryFn: () => eciperay.discovery.listSaved(),
    enabled: isSignedIn && detailRoute !== null,
  });
  const isFavorite =
    detailRoute !== null &&
    (savedRecipes?.some(item => item.recipeId === detailRoute.recipeId) ??
      false);
  const toggleFavoriteMutation = useMutation({
    mutationFn: async () => {
      if (!detailRoute) {
        return;
      }
      if (isFavorite) {
        await eciperay.discovery.unsave(detailRoute.recipeId);
      } else {
        await eciperay.discovery.save(detailRoute.recipeId);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.savedRecipes(session?.user?.id ?? 'anonymous'),
      });
    },
  });
  // The slim bar's share (the #818 wiring of the detail hosts'
  // shareRecipe flow, #534): an Eciperay link, never recipe text.
  // Public recipes need no token; for a signed-in viewer of a
  // non-public recipe the server mints the share token on first
  // use; a signed-out viewer can only be viewing a public recipe
  // (or one their incoming share token already admits), so the
  // incoming token rides along. The bar has no feedback surface —
  // the owner host's in-page share keeps its action message — so
  // a failed or dismissed share simply ends here.
  const handleDetailShare = async () => {
    if (!detailRoute) {
      return;
    }
    try {
      const recipe = isSignedIn
        ? await eciperay.recipes.get(detailRoute.recipeId)
        : (
            await eciperay.recipes.getPublic(detailRoute.recipeId, {
              slug: detailRoute.slug,
              shareToken: incomingShareToken,
            })
          ).recipe;
      const shareToken =
        recipe.visibility === 'public' || !isSignedIn
          ? incomingShareToken
          : (await eciperay.recipes.getShareLink(recipe.id)).shareToken;
      await shareRecipe(recipe, shareToken ? {shareToken} : {});
    } catch {
      // Best-effort by design (see above): a dismissed share sheet
      // (AbortError) or a failed fetch leaves the page untouched.
    }
  };
  const contextualHeader: AppShellPageContextualHeader | undefined =
    detailRoute
      ? {
          title: 'Recipe',
          back: {href: '/recipes'},
          share: {
            onPress: () => {
              void handleDetailShare();
            },
          },
          // Wired but not shown (#818; #881 flips the gate above):
          // the favorite member only crosses when enabled, so the
          // DS renders no favorite button today.
          ...(recipeDetailFavoriteEnabled
            ? {
                favorite: {
                  isFavorite,
                  onPress: () => {
                    toggleFavoriteMutation.mutate();
                  },
                },
              }
            : {}),
        }
      : undefined;
  const [term, setTerm] = useState(queryParam);
  // Header search (#409, carried through the DS search slot #542):
  // the field reflects the Recipes browse's `q` param, and
  // submitting navigates to /recipes with the typed term as `q` —
  // an empty term just navigates to the browse.
  useEffect(() => {
    setTerm(queryParam);
  }, [queryParam]);

  return (
    <>
      {/* The authenticated head (#414): title + noindex for every
          signed-in page. Signed-out renders skip it — their pages
          carry their own public, indexable head. */}
      {isSignedIn ? <AuthenticatedPageHead /> : null}
      <AppShellPage
        brand={{label: 'Eciperay', href: '/', mark: 'eciperay'}}
        contextualHeader={contextualHeader}
        navItems={visibleNavItems}
        // A failed /auth/me is not a non-admin verdict (#650 review):
        // the failure surfaces as a DS-rendered header action (data +
        // callback only — app code never styles its own panels,
        // Stephen 2026-11-21 / DS #119) that retries the load, while
        // Admin stays hidden and the rest of the shell keeps working.
        // A proper shell notice slot is the DS gap design-system #765.
        actions={
          !isSignedIn
            ? [{id: 'sign-in', label: 'Sign in', href: '/login'}]
            : meLoadFailed
              ? [
                  {
                    id: 'profile-load-retry',
                    label: 'Try again',
                    onPress: () => {
                      void refetchMe();
                    },
                  },
                ]
              : undefined
        }
        navLabel="Eciperay sections"
        activeItemId={activeItemIdFor(pathname)}
        search={{
          label: 'Search recipes',
          placeholder: 'Search recipes…',
          // The single search field (#806, DS #973): the header
          // search drives the recipes page, and its inline help
          // trigger opens the #611 syntax popover — the help data
          // is host content (@eciperay/client's recipeSearchHelp).
          searchHelp: recipeSearchHelp,
          value: term,
          onValueChange: setTerm,
          onSubmit: () => {
            const query = term.trim();
            void navigate(
              query ? `/recipes?q=${encodeURIComponent(query)}` : '/recipes',
            );
          },
        }}
        footer={sharedFooter}
        consentBanner={consentBanner}
        installBanner={installBanner}
        feedbackBubble={feedbackBubble}
      >
        {children ?? <Outlet />}
      </AppShellPage>
    </>
  );
};
