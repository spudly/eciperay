import type {AppShellPageProps} from '@eciperay/client/AppShellPage';
import {profileAvatarName} from '@eciperay/client/profileAvatarName';

/**
 * SSR view-model for the host AppShellPage header/footer wrap (#793;
 * the @eciperay/client copy since the #995 rewire): mirrors the web
 * host's AppShell (packages/web/src/components/AppShell.tsx) as
 * data — the server cannot import from the web package. A signed-out
 * viewer gets the public nav (Home, Recipes) plus a Sign in action;
 * a signed-in viewer gets the full nav, with the admin-only Tags
 * item only for admins (the /auth/me isAdmin rule, #621), and the
 * profile destination in the nav itself, so no header actions. The
 * header search is data with inert callbacks, exactly like the page
 * intent callbacks: the client re-renders the shell with live
 * callbacks on takeover.
 *
 * Nav-item kinds (#942): this shell passes no `kind` on any item,
 * deliberately — the SSR HTML keeps the label-only form it has
 * always rendered. The web AppShell passes kinds (kind: 'admin' for
 * the Tags item) and the client takeover renders the DS glyphs
 * live.
 */

export type SsrShellVariant = {
  signedIn: boolean;
  isAdmin: boolean;
  /** The signed-in user's display name from their user record, when set. */
  displayName?: string | null;
  /** The signed-in user's account email — the avatar-name fallback. */
  email?: string | null;
};

const noop = () => {
  // Intentionally inert in server-rendered HTML.
};

const allNavItems: NonNullable<AppShellPageProps['navItems']> = [
  {id: 'home', label: 'Home', href: '/'},
  {id: 'recipes', label: 'Recipes', href: '/recipes'},
  {id: 'meals', label: 'Meals', href: '/meals?tab=plans'},
  {id: 'add', label: 'Add', href: '/add'},
  {id: 'tags', label: 'Tags', href: '/tags'},
  {id: 'profile', label: 'Profile', href: '/profile'},
];

const publicNavItemIds: ReadonlySet<string> = new Set(['home', 'recipes']);

// The web host's shared footer data (legalDocumentData.ts sharedFooter),
// mirrored here as in buildRecipesPageProps.
const ssrShellFooter: NonNullable<AppShellPageProps['footer']> = {
  brand: {label: 'Eciperay', href: '/'},
  columns: [
    {
      title: 'Explore',
      links: [
        {label: 'Discover', href: '/recipes'},
        {label: 'Home', href: '/'},
      ],
    },
    {
      title: 'Account',
      links: [
        {label: 'Sign in', href: '/login'},
        {label: 'Create account', href: '/signup'},
        {label: 'Pricing', href: '/pay'},
      ],
    },
    {
      title: 'Legal',
      links: [
        {label: 'Privacy Policy', href: '/privacy'},
        {label: 'Terms of Service', href: '/terms'},
        {
          label: 'Do Not Sell or Share My Personal Information',
          href: '/privacy/consent',
        },
      ],
    },
  ],
  storeLinks: [],
  socialLinks: [],
};

export const buildAppShellProps = (
  variant: SsrShellVariant,
  activeItemId: string | null,
): Omit<AppShellPageProps, 'children' | 'navItems'> & {
  // The builder always supplies the nav items (the shell's public
  // or signed-in set), so its callers and tests read them as
  // present even though the page prop itself is optional.
  navItems: NonNullable<AppShellPageProps['navItems']>;
} => ({
  brand: {label: 'Eciperay', href: '/'},
  // The profile item's avatarName (#941) mirrors the web host: the
  // signed-in user's name (display name, else email-derived), never
  // the label "Profile".
  navItems: (
    !variant.signedIn
      ? allNavItems.filter(item => publicNavItemIds.has(item.id))
      : variant.isAdmin
        ? allNavItems
        : allNavItems.filter(item => item.id !== 'tags')
  ).map(item => {
    const avatarName =
      item.id === 'profile' ? profileAvatarName(variant) : undefined;
    return avatarName ? {...item, avatarName} : item;
  }),
  navLabel: 'Eciperay sections',
  activeItemId,
  actions: !variant.signedIn
    ? [{id: 'sign-in', label: 'Sign in', href: '/login'}]
    : undefined,
  // The searchHelp field (DS #973) is the #611 grammar as data,
  // mirroring @eciperay/client's recipeSearchHelp (the server cannot
  // import the client subpath for this — it mirrors the shell data
  // here, as with the footer above).
  search: {
    label: 'Search recipes',
    placeholder: 'Search recipes…',
    // The single search field's syntax help (#806, DS #973): the
    // #611 grammar as data, mirroring @eciperay/client's
    // recipeSearchHelp (the server cannot import the client subpath
    // for this — it mirrors the shell data here, as above).
    searchHelp: {
      label: 'Search syntax',
      title: 'Search syntax',
      intro: 'Combine plain words with qualifiers — every term must match.',
      entries: [
        {
          syntax: 'chicken',
          description: 'Matches the title, description, or an ingredient.',
        },
        {
          syntax: '"chicken soup"',
          description: 'Exact phrase, words in order.',
        },
        {
          syntax: 'title:soup',
          description: 'Search titles only. Also desc:, ingredient:, tag:.',
        },
        {
          syntax: 'tag:dinner,quick',
          description: 'Has either tag (comma means or).',
        },
        {
          syntax: '-ingredient:peanuts',
          description: 'Exclude a word or qualifier.',
        },
        {
          syntax: 'is:public',
          description: 'Limit by scope: public, shared, or mine.',
        },
        {
          syntax: 'calories:<600',
          description:
            'Numeric comparison — also rating:, protein:, satiety: with >, >=, <, <=.',
        },
      ],
    },
    value: '',
    onValueChange: noop,
    onSubmit: noop,
  },
  footer: ssrShellFooter,
});
