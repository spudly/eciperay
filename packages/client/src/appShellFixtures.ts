import type {BigFooterData} from '@spudly/ui/pages';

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
export const eciperayFooterFixture: BigFooterData = {
  brand: {label: 'Eciperay', href: '/', mark: 'eciperay'},
  columns: [
    {
      title: 'Product',
      links: [
        {label: 'Recipes', href: '/recipes'},
        {label: 'Meal plans', href: '/meal-plans'},
        {label: 'Discover', href: '/discover'},
      ],
    },
    {
      title: 'Company',
      links: [
        {label: 'About', href: '/about'},
        {label: 'Feedback', href: '/feedback'},
      ],
    },
    {
      title: 'Legal',
      links: [
        {label: 'Privacy Policy', href: '/privacy'},
        {label: 'Terms of Service', href: '/terms'},
        {
          label: 'Do Not Sell or Share My Personal Information',
          href: '/do-not-sell-or-share',
        },
      ],
    },
  ],
  storeLinks: [
    {label: 'Download on the App Store', href: '/app-store', store: 'app-store'},
    {label: 'Get it on Google Play', href: '/google-play', store: 'google-play'},
  ],
  socialLinks: [
    {label: 'Eciperay on Facebook', href: '/social/facebook', icon: 'facebook'},
    {label: 'Eciperay on Instagram', href: '/social/instagram', icon: 'instagram'},
    {label: 'Eciperay on Twitter', href: '/social/twitter', icon: 'twitter'},
  ],
};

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
