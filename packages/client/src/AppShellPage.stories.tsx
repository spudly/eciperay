import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState, type ReactNode} from 'react';

import {
  eciperayFooterFixture,
  eciperayInstallBannerFixture,
  shellConsentBannerFixture,
} from './appShellFixtures.js';
import {
  AppShellPage,
  type AppShellPageNavItem,
  type AppShellPageProps,
} from './AppShellPage.js';

/**
 * Stories for the migrated AppShellPage (#995, DS #1137), copied
 * from spudly/design-system `main` beside the page copy; they run
 * in the web host's Storybook (#991), which globs @eciperay/client
 * stories since the pages moved there (#1033). The DS stories composed
 * their stand-in page surface from DS-internal Card / SectionCard
 * / Text widgets, which are not package exports, so the surface
 * here is plain host text — the shell chrome is the subject.
 */
const meta: Meta<typeof AppShellPage> = {
  title: 'Pages/AppShellPage',
  component: AppShellPage,
};

export default meta;
type Story = StoryObj<typeof AppShellPage>;

function RecipesContent() {
  return (
    <>
      <p>Weeknight chicken</p>
      <p>Vegetable beef soup</p>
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

function renderShell(extra: ShellExtra = {}, children?: ReactNode) {
  const has = (key: keyof ShellExtra) =>
    Object.prototype.hasOwnProperty.call(extra, key);
  const props: AppShellPageProps = {
    brand: {label: 'Eciperay', href: '/', mark: 'eciperay'},
    navItems: extra.navItems ?? eciperayNav,
    navLabel: 'Eciperay sections',
    activeItemId: extra.activeItemId ?? 'recipes',
    children: children ?? <RecipesContent />,
  };
  const {
    actions,
    footer,
    search,
    notice,
    consentBanner,
    installBanner,
    tabBar,
    feedbackBubble,
    onReload,
  } = extra;
  if (actions !== undefined) props.actions = actions;
  if (footer !== undefined) props.footer = footer;
  else if (!has('footer')) props.footer = eciperayFooterFixture;
  if (search !== undefined) props.search = search;
  if (notice !== undefined) props.notice = notice;
  if (consentBanner !== undefined) props.consentBanner = consentBanner;
  if (installBanner !== undefined) props.installBanner = installBanner;
  if (tabBar !== undefined) props.tabBar = tabBar;
  if (feedbackBubble !== undefined) props.feedbackBubble = feedbackBubble;
  if (onReload !== undefined) props.onReload = onReload;
  return (
    <>
      <AppShellPage {...props} />
    </>
  );
}

/** The Eciperay shell as the app renders it: nav in the header, Recipes current, footer. */
export const Default: Story = {
  render: () => renderShell(),
};

/** Header search supplied: the shell keeps the host's header search as DS chrome. */
export const WithSearch: Story = {
  render: () =>
    renderShell({
      search: {
        label: 'Search recipes',
        placeholder: 'Search recipes',
        value: 'soup',
        onValueChange: () => {},
        onSubmit: () => {},
      },
    }),
};

/** Nav items may omit the icon kind — the label alone renders. */
export const NoIcons: Story = {
  render: () =>
    renderShell({navItems: labelOnlyNav, activeItemId: 'home'}),
};

/** The signed-out shell: header actions are links (Sign in / Create account navigate). */
export const LinkActions: Story = {
  render: () =>
    renderShell({
      activeItemId: 'home',
      actions: [
        {id: 'sign-in', label: 'Sign in', href: '/sign-in'},
        {id: 'create-account', label: 'Create account', href: '/sign-up'},
      ],
    }),
};

/** No footer data supplied: no footer band renders and none is reserved. */
export const NoFooter: Story = {
  render: () => renderShell({activeItemId: 'meals', footer: undefined}),
};

/** With a non-blocking notice: message plus a recovery action, above the content. */
export const WithNoticeAction: Story = {
  render: () =>
    renderShell({
      notice: {
        message: 'Your profile could not be loaded.',
        action: {label: 'Try again', onPress: () => {}},
      },
    }),
};

/** Consent outstanding: the shell renders the bottom-pinned consent banner itself. */
export const WithConsentBanner: Story = {
  render: () => renderShell({consentBanner: shellConsentBannerFixture}),
};

/** Install prompt not yet dismissed: the shell renders the install banner itself. */
export const WithInstallBanner: Story = {
  render: () =>
    renderShell({installBanner: eciperayInstallBannerFixture}),
};

/** Native tab bar: the shell renders the bottom tab bar itself from the tabBar data. */
export const WithTabBar: Story = {
  render: () =>
    renderShell({
      tabBar: {
        tabs: [
          {id: 'home', label: 'Home'},
          {id: 'recipes', label: 'Recipes'},
          {id: 'meals', label: 'Meals'},
          {id: 'add', label: 'Add'},
          {id: 'profile', label: 'Profile'},
        ],
        activeTabId: 'recipes',
        onTabSelect: () => {},
        label: 'Eciperay sections',
      },
    }),
};

function ContextualHeaderDemo() {
  const [isFavorite, setIsFavorite] = useState(false);
  return (
    <AppShellPage
      contextualHeader={{
        title: 'Recipe',
        back: {href: '/recipes'},
        share: {onPress: () => {}},
        favorite: {
          isFavorite,
          onPress: () => {
            setIsFavorite(value => !value);
          },
        },
      }}
      footer={eciperayFooterFixture}
    >
      <RecipesContent />
    </AppShellPage>
  );
}

/** The contextual header: the slim bar for detail routes — back link + page title + share / favorite actions. */
export const ContextualHeader: Story = {
  render: () => <ContextualHeaderDemo />,
};

function ShellWithFeedbackBubble() {
  const [open, setOpen] = useState(false);
  return renderShell({
    feedbackBubble: {
      open,
      onToggle: () => {
        setOpen(current => !current);
      },
      children: <p>The host's feedback form renders here.</p>,
    },
  });
}

/** Feedback bubble closed: the shell renders the floating bubble itself; the host supplies only the form slot and open state. */
export const WithFeedbackBubble: Story = {
  render: () => <ShellWithFeedbackBubble />,
};
