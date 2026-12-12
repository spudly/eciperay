import {fireEvent, screen} from '@testing-library/react';
import {Text} from 'tamagui';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  eciperayFooterFixture,
  eciperayInstallBannerFixture,
  shellConsentBannerFixture,
} from './appShellFixtures.js';
import {AppShellPage, type AppShellPageNavItem} from './AppShellPage.js';

const PAGE_SURFACE_LABEL = 'Page surface';

const navItems: AppShellPageNavItem[] = [
  {id: 'home', label: 'Home', href: '/', kind: 'home'},
  {id: 'recipes', label: 'Recipes', href: '/recipes', kind: 'recipes'},
  {id: 'profile', label: 'Profile', href: '/profile', kind: 'profile'},
];

// Dedicated tests for the migrated AppShellPage host module
// (#995, DS #1137; per DS #1103 the page has its own test file),
// adapted from the web package's Vitest setup to this package's
// Jest setup (pageTestUtils, jest.fn in place of vi.fn):
// the host module renders the DS page view with the props passed
// straight through — the brand and nav as real links with exactly
// the active item current, the header search as a landmark field,
// the footer band from footer data, and a notice's recovery
// action firing its callback. The shell's host wiring (nav
// derivation, banner state, favorite plumbing) stays covered by
// AppShell's own tests.
describe('AppShellPage', () => {
  test('renders brand and nav as links with exactly the active item current', async () => {
    await renderWithProviders(
      <AppShellPage
        brand={{label: 'Eciperay', href: '/'}}
        navItems={navItems}
        navLabel="Eciperay sections"
        activeItemId="recipes"
      >
        <Text>{PAGE_SURFACE_LABEL}</Text>
      </AppShellPage>,
    );
    expect(screen.getByRole('link', {name: 'Eciperay'})).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('link', {name: 'Recipes'})).toHaveAttribute(
      'href',
      '/recipes',
    );
    expect(screen.getByRole('link', {name: 'Profile'})).toHaveAttribute(
      'href',
      '/profile',
    );
    const currents = document.querySelectorAll('[aria-current="page"]');
    expect(currents).toHaveLength(1);
    expect(currents[0]).toHaveAttribute('href', '/recipes');
    expect(screen.getByText('Page surface')).toBeInTheDocument();
  });

  test('renders href actions as links and callback actions as buttons', async () => {
    await renderWithProviders(
      <AppShellPage
        brand={{label: 'Eciperay', href: '/'}}
        navItems={navItems}
        activeItemId="home"
        actions={[
          {id: 'sign-in', label: 'Sign in', href: '/sign-in'},
          {id: 'sign-out', label: 'Sign out', onPress: () => {
            /* noop */
          }},
        ]}
      >
        <Text>{PAGE_SURFACE_LABEL}</Text>
      </AppShellPage>,
    );
    expect(screen.getByRole('link', {name: 'Sign in'})).toHaveAttribute(
      'href',
      '/sign-in',
    );
    expect(screen.getByRole('button', {name: 'Sign out'})).toBeInTheDocument();
  });

  test('renders the header search inside a search landmark with its value', async () => {
    await renderWithProviders(
      <AppShellPage
        brand={{label: 'Eciperay', href: '/'}}
        navItems={navItems}
        activeItemId="recipes"
        search={{
          label: 'Search recipes',
          placeholder: 'Search recipes',
          value: 'soup',
          onValueChange: () => {
            /* noop */
          },
          onSubmit: () => {
            /* noop */
          },
        }}
      >
        <Text>{PAGE_SURFACE_LABEL}</Text>
      </AppShellPage>,
    );
    expect(screen.getByRole('search')).toBeInTheDocument();
    expect(screen.getByLabelText('Search recipes')).toHaveValue('soup');
  });

  test('renders the footer band from footer data and no band without it', async () => {
    const {unmount} = await renderWithProviders(
      <AppShellPage
        brand={{label: 'Eciperay', href: '/'}}
        navItems={navItems}
        activeItemId="home"
        footer={eciperayFooterFixture}
      >
        <Text>{PAGE_SURFACE_LABEL}</Text>
      </AppShellPage>,
    );
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByText('Product')).toBeInTheDocument();
    unmount();
    await renderWithProviders(
      <AppShellPage
        brand={{label: 'Eciperay', href: '/'}}
        navItems={navItems}
        activeItemId="home"
      >
        <Text>{PAGE_SURFACE_LABEL}</Text>
      </AppShellPage>,
    );
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });

  test('renders a notice above the content and fires its action', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <AppShellPage
        brand={{label: 'Eciperay', href: '/'}}
        navItems={navItems}
        activeItemId="recipes"
        notice={{
          message: 'Your profile could not be loaded.',
          action: {label: 'Try again', onPress},
        }}
      >
        <Text>{PAGE_SURFACE_LABEL}</Text>
      </AppShellPage>,
    );
    expect(
      screen.getByText('Your profile could not be loaded.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Page surface')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Try again'}));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('renders the consent banner from banner data', async () => {
    await renderWithProviders(
      <AppShellPage
        brand={{label: 'Eciperay', href: '/'}}
        navItems={navItems}
        activeItemId="recipes"
        consentBanner={shellConsentBannerFixture}
      >
        <Text>{PAGE_SURFACE_LABEL}</Text>
      </AppShellPage>,
    );
    expect(
      screen.getByText(/We use cookies and analytics as described in our/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'privacy policy'})).toHaveAttribute(
      'href',
      '/privacy',
    );
  });

  test('fires the consent banner fixture accept and decline actions', async () => {
    await renderWithProviders(
      <AppShellPage
        brand={{label: 'Eciperay', href: '/'}}
        navItems={navItems}
        activeItemId="recipes"
        consentBanner={shellConsentBannerFixture}
      >
        <Text>{PAGE_SURFACE_LABEL}</Text>
      </AppShellPage>,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Accept'}));
    fireEvent.click(screen.getByRole('button', {name: 'Decline'}));
    // The fixture callbacks are host-side no-ops: the banner stays
    // rendered (the host owns consent state) and the page is intact.
    expect(
      screen.getByText(/We use cookies and analytics as described in our/),
    ).toBeInTheDocument();
    expect(screen.getByText('Page surface')).toBeInTheDocument();
  });

  test('renders the install banner from banner data and fires its dismiss action', async () => {
    await renderWithProviders(
      <AppShellPage
        brand={{label: 'Eciperay', href: '/'}}
        navItems={navItems}
        activeItemId="recipes"
        installBanner={eciperayInstallBannerFixture}
      >
        <Text>{PAGE_SURFACE_LABEL}</Text>
      </AppShellPage>,
    );
    expect(
      screen.getByText('Get the Eciperay app for the best cooking experience.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: 'Download on the App Store'}),
    ).toHaveAttribute('href', '/app-store');
    expect(
      screen.getByRole('link', {name: 'Get it on Google Play'}),
    ).toHaveAttribute('href', '/google-play');
    fireEvent.click(
      screen.getByRole('button', {name: 'Dismiss install banner'}),
    );
    // The fixture dismiss callback is a host-side no-op: dismissal
    // state belongs to the host, so the page content stays intact.
    expect(screen.getByText('Page surface')).toBeInTheDocument();
  });
});
