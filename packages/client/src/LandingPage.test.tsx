import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './feedbackFixtures.js';
import {
  eciperayInstallBannerFixture,
  landingFixture,
  shellConsentBannerFixture,
} from './landingFixtures.js';
import {LandingPage} from './LandingPage.js';

// Dedicated tests for the migrated LandingPage host module
// (#1006, DS #1137; per DS #1103 the page has its own test
// file): the host module renders the DS page view with the
// props passed straight through — the hero title and subtitle,
// the three CTAs as real anchor links carrying the props'
// hrefs (the navigation rule: a control that navigates is a
// link, never a button), the three fixed feature slots in
// order, and the footer when the host supplies one; no banner
// renders without banner data, and with banner data (#879) the
// page renders the consent and install banners itself and
// fires the host's callbacks. The hosts' copy constants,
// consent record, and install dismissal state stay covered by
// the hosts' own tests.
describe('LandingPage', () => {
  test('renders the hero, the CTA links, and the three feature slots', async () => {
    await renderWithProviders(<LandingPage {...landingFixture} />);
    expect(
      screen.getByText('Your recipes, organized and ready to cook'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Save recipes from anywhere, tweak them/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: 'Discover public recipes'}),
    ).toHaveAttribute('href', '/discover');
    expect(screen.getByRole('link', {name: 'Sign up free'})).toHaveAttribute(
      'href',
      '/signup',
    );
    expect(
      screen.getByRole('link', {name: 'Get the mobile app'}),
    ).toHaveAttribute('href', '/get-the-app');
    expect(screen.getByText('Import from anywhere')).toBeInTheDocument();
    expect(
      screen.getByText(/Paste a URL, photo, or notes/),
    ).toBeInTheDocument();
    expect(screen.getByText('Cook with confidence')).toBeInTheDocument();
    expect(screen.getByText('Share on your terms')).toBeInTheDocument();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <LandingPage {...landingFixture} footer={eciperayFooterFixture} />,
    );
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('renders no banner when the host supplies no banner data', async () => {
    await renderWithProviders(<LandingPage {...landingFixture} />);
    expect(
      screen.queryByText(/We use cookies and analytics/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        'Get the Eciperay app for the best cooking experience.',
      ),
    ).not.toBeInTheDocument();
  });

  test('renders the consent banner from banner data and fires its actions', async () => {
    const onAccept = jest.fn();
    const onDecline = jest.fn();
    await renderWithProviders(
      <LandingPage
        {...landingFixture}
        consentBanner={{
          ...shellConsentBannerFixture,
          onAccept,
          onDecline,
        }}
      />,
    );
    expect(
      screen.getByText(/We use cookies and analytics as described in our/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'privacy policy'})).toHaveAttribute(
      'href',
      '/privacy',
    );
    fireEvent.click(screen.getByRole('button', {name: 'Accept'}));
    fireEvent.click(screen.getByRole('button', {name: 'Decline'}));
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onDecline).toHaveBeenCalledTimes(1);
  });

  test('renders both banners with the fixture callbacks as-is', async () => {
    await renderWithProviders(
      <LandingPage
        {...landingFixture}
        consentBanner={shellConsentBannerFixture}
        installBanner={eciperayInstallBannerFixture}
      />,
    );
    expect(
      screen.getByText(/We use cookies and analytics as described in our/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Get the Eciperay app for the best cooking experience.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Accept'}));
    fireEvent.click(screen.getByRole('button', {name: 'Decline'}));
    fireEvent.click(
      screen.getByRole('button', {name: 'Dismiss install banner'}),
    );
  });

  test('renders the install banner from banner data and fires its dismiss action', async () => {
    const onDismiss = jest.fn();
    await renderWithProviders(
      <LandingPage
        {...landingFixture}
        installBanner={{...eciperayInstallBannerFixture, onDismiss}}
      />,
    );
    expect(
      screen.getByText(
        'Get the Eciperay app for the best cooking experience.',
      ),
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
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
