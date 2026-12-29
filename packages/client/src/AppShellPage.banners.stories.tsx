/* eslint-disable test-colocation/exact-base-name -- split from AppShellPage.stories.tsx for the file line limit; same component, so there is no AppShellPage.banners source module for this companion to colocate with (#858 tranche 13) */
import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState, type FC, type ReactNode} from 'react';
import {Text} from 'tamagui';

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
 * Banner, tab-bar, and contextual-header stories for the migrated AppShellPage
 * (#995, DS #1137; split from AppShellPage.stories.tsx for the file line limit).
 * Storybook 11 rejects duplicate titles, so this companion carries its own
 * 'Pages/AppShellPage/Banners' title instead of sharing 'Pages/AppShellPage'.
 * The stand-in page surface is Tamagui Text — the shell chrome is the subject.
 */
const meta: Meta<typeof AppShellPage> = {
  title: 'Pages/AppShellPage/Banners',
  component: AppShellPage,
};

export default meta;
type Story = StoryObj<typeof AppShellPage>;

const noop = () => {
  /* noop */
};

type RecipesContentProps = Record<string, never>;

const RecipesContent: FC<RecipesContentProps> = () => {
  return (
    <>
      <Text>Weeknight chicken</Text>
      <Text>Vegetable beef soup</Text>
    </>
  );
};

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
    avatarName: 'Alex Morgan',
  },
];

type ShellExtra = {
  [K in keyof AppShellPageProps]?: AppShellPageProps[K] | undefined;
};

const shellTabBar = {
  tabs: [
    {id: 'home', label: 'Home'},
    {id: 'recipes', label: 'Recipes'},
    {id: 'meals', label: 'Meals'},
    {id: 'add', label: 'Add'},
    {id: 'profile', label: 'Profile'},
  ],
  activeTabId: 'recipes',
  onTabSelect: noop,
  label: 'Eciperay sections',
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
 * Consent outstanding: the shell renders the bottom-pinned consent banner
 * itself.
 */
export const WithConsentBanner: Story = {
  render: () => renderShell({consentBanner: shellConsentBannerFixture}),
};

/**
 * Install prompt not yet dismissed: the shell renders the install banner
 * itself.
 */
export const WithInstallBanner: Story = {
  render: () => renderShell({installBanner: eciperayInstallBannerFixture}),
};

/**
 * Native tab bar: the shell renders the bottom tab bar itself from the tabBar
 * data.
 */
export const WithTabBar: Story = {
  render: () => renderShell({tabBar: shellTabBar}),
};

type ContextualHeaderDemoProps = Record<string, never>;

const ContextualHeaderDemo: FC<ContextualHeaderDemoProps> = () => {
  const [isFavorite, setIsFavorite] = useState(false);
  return (
    <AppShellPage
      contextualHeader={{
        title: 'Recipe',
        back: {href: '/recipes'},
        share: {onPress: noop},
        favorite: {
          isFavorite,
          onPress: () => {
            setIsFavorite(v => !v);
          },
        },
      }}
      footer={eciperayFooterFixture}
    >
      <RecipesContent />
    </AppShellPage>
  );
};

/**
 * The contextual header: the slim bar for detail routes — back link + page
 * title + share / favorite actions.
 */
export const ContextualHeader: Story = {render: () => <ContextualHeaderDemo />};

type ShellWithFeedbackBubbleProps = Record<string, never>;

const ShellWithFeedbackBubble: FC<ShellWithFeedbackBubbleProps> = () => {
  const [open, setOpen] = useState(false);
  return renderShell({
    feedbackBubble: {
      open,
      onToggle: () => {
        setOpen(current => !current);
      },
      children: <Text>The host's feedback form renders here.</Text>,
    },
  });
};

/**
 * Feedback bubble closed: the shell renders the floating bubble itself; the
 * host supplies only the form slot and open state.
 */
export const WithFeedbackBubble: Story = {
  render: () => <ShellWithFeedbackBubble />,
};
