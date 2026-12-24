
import type {
  AppShellPageConsentBanner,
  AppShellPageInstallBanner,
} from './AppShellPage.js';

/**
 * Story fixtures for the migrated AppShellPage (#995), copied
 * from spudly/design-system `main` (src/pages/shared/fixtures/):
 * the footer fixture carries the Legal column convention
 * (Privacy, Terms, and "Do Not Sell or Share My Personal
 * Information", #408) as caller data, the consent banner fixture
 * is the analytics-consent copy as hosts pass it, and the install
 * banner fixture is Eciperay's mobile-app prompt as the host
 * passes it. Hrefs are root-relative story destinations.
 */
export {eciperayFooterFixture} from './eciperayFooterFixture.js';

export const shellConsentBannerFixture: AppShellPageConsentBanner = {
  messageBeforeLink: 'We use cookies and analytics as described in our',
  linkLabel: 'privacy policy',
  linkHref: '/privacy',
  messageAfterLink: '.',
  onAccept: () => {
    /* noop */
  },
  onDecline: () => {
    /* noop */
  },
};

export const eciperayInstallBannerFixture: AppShellPageInstallBanner = {
  message: 'Get the Eciperay app for the best cooking experience.',
  links: [
    {label: 'Download on the App Store', href: '/app-store'},
    {label: 'Get it on Google Play', href: '/google-play'},
  ],
  onDismiss: () => {
    /* noop */
  },
};
