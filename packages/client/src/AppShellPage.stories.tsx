import type {Meta, StoryObj} from '@storybook/react-vite';
import type {ReactNode} from 'react';
import {Text} from 'tamagui';

import {eciperayFooterFixture} from './appShellFixtures.js';
import {
  AppShellPage,
  type AppShellPageNavItem,
  type AppShellPageProps,
} from './AppShellPage.js';

/**
 * Stories for the migrated AppShellPage (#995, DS #1137), copied from
 * spudly/design-system `main` beside the page copy; they run in the web host's
 * Storybook (#991), which globs @eciperay/client stories since the pages moved
 * there (#1033). The DS stories composed their stand-in page surface from
 * DS-internal widgets, which are not package exports, so the surface here is
 * Tamagui Text — the shell chrome is the subject.
 */
const meta: Meta<typeof AppShellPage> = {
  title: 'Pages/AppShellPage',
  component: AppShellPage,
};

export default meta;
type Story = StoryObj<typeof AppShellPage>;

const WEEKNIGHT_CHICKEN_LABEL = 'Weeknight chicken';
const VEGETABLE_BEEF_SOUP_LABEL = 'Vegetable beef soup';

const noop = () => {
  /* noop */
};

function RecipesContent() {
  return (
    <>
      <Text>{WEEKNIGHT_CHICKEN_LABEL}</Text>
      <Text>{VEGETABLE_BEEF_SOUP_LABEL}</Text>
    </>
  );
}

const eciperayNav: AppShellPageNavItem[] = [
  {id: 'home', label: 'Home', href: '/', kind: 'home'},
  {id: 'recipes', label: 'Recipes', href: '/recipes', kind: 'recipes'},
  {id: 'meals', label: 'Meals', href: '/meals', kind: 'meals'},
  {id: 'shared', label: 'Shared with me', href: '/shared', kind: 'shared'},
  {id: 'add', label: 'Add', href: '/add', kind: 'add'},
  {id: 'tags', label: 'Tags', href: '/tags', kind: 'tags'},
  {
    id: 'profile',
    label: 'Profile',
    href: '/profile',
    kind: 'profile',
    avatarName: 'Stephen Sorensen',
  },
];

const labelOnlyNav: AppShellPageNavItem[] = eciperayNav.map(
  ({kind: _kind, ...item}) => item,
);

type ShellExtra = {
  [K in keyof AppShellPageProps]?: AppShellPageProps[K] | undefined;
};

const shellSearch = {
  label: 'Search recipes',
  placeholder: 'Search recipes',
  value: 'soup',
  onValueChange: noop,
  onSubmit: noop,
};

const linkActions = [
  {id: 'sign-in', label: 'Sign in', href: '/sign-in'},
  {id: 'create-account', label: 'Create account', href: '/sign-up'},
];

const shellNotice = {
  message: 'Your profile could not be loaded.',
  action: {label: 'Try again', onPress: noop},
};

function renderShell(extra: ShellExtra = {}, children?: ReactNode) {
  const props: AppShellPageProps = {
    brand: {label: 'Eciperay', href: '/', mark: 'eciperay'},
    navItems: extra.navItems ?? eciperayNav,
    navLabel: 'Eciperay sections',
    activeItemId: extra.activeItemId ?? 'recipes',
    children: children ?? <RecipesContent />,
  };
  const keys: (keyof ShellExtra)[] = [
    'actions',
    'footer',
    'search',
    'notice',
    'consentBanner',
    'installBanner',
    'tabBar',
    'feedbackBubble',
    'onReload',
  ];
  for (const key of keys) {
    if (extra[key] !== undefined) Object.assign(props, {[key]: extra[key]});
  }
  if (!('footer' in extra)) props.footer = eciperayFooterFixture;
  return <AppShellPage {...props} />;
}

/**
 * The Eciperay shell as the app renders it: nav in the header, Recipes current,
 * footer.
 */
export const Default: Story = {render: () => renderShell()};

/**
 * Header search supplied: the shell keeps the host's header search as DS
 * chrome.
 */
export const WithSearch: Story = {
  render: () => renderShell({search: shellSearch}),
};

/** Nav items may omit the icon kind — the label alone renders. */
export const NoIcons: Story = {
  render: () => renderShell({navItems: labelOnlyNav, activeItemId: 'home'}),
};

/**
 * The signed-out shell: header actions are links (Sign in / Create account
 * navigate).
 */
export const LinkActions: Story = {
  render: () => renderShell({activeItemId: 'home', actions: linkActions}),
};

/** No footer data supplied: no footer band renders and none is reserved. */
export const NoFooter: Story = {
  render: () => renderShell({activeItemId: 'meals', footer: undefined}),
};

/**
 * With a non-blocking notice: message plus a recovery action, above the
 * content.
 */
export const WithNoticeAction: Story = {
  render: () => renderShell({notice: shellNotice}),
};
