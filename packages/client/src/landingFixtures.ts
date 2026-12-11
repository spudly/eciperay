import type {
  LandingPageConsentBanner,
  LandingPageInstallBanner,
  LandingPageProps,
} from './LandingPage.js';

/**
 * Story/test fixtures for the migrated LandingPage (#1006),
 * copied from spudly/design-system `main`
 * (src/pages/shared/fixtures/): the landing fixture mirrors
 * @eciperay/client's landingCopy constants (the host's copy
 * source of truth) and the CTA shape the web host passes —
 * Discover and Sign up routes plus the mobile-app install
 * link; the consent banner fixture is the analytics-consent
 * copy as the hosts pass it, and the install banner fixture
 * is Eciperay's mobile-app prompt as the host passes it. The
 * install href is a same-shaped stand-in: the page fixtures
 * ban URL literals so screenshots stay deterministic; the
 * host passes the real install URL. Hrefs are root-relative
 * story destinations.
 */
export const landingFixture: Pick<
  LandingPageProps,
  | 'heroTitle'
  | 'heroSubtitle'
  | 'discoverCta'
  | 'signUpCta'
  | 'getAppCta'
  | 'featureOne'
  | 'featureTwo'
  | 'featureThree'
> = {
  heroTitle: 'Your recipes, organized and ready to cook',
  heroSubtitle:
    'Save recipes from anywhere, tweak them, and share what you love with friends or the community.',
  discoverCta: {label: 'Discover public recipes', href: '/discover'},
  signUpCta: {label: 'Sign up free', href: '/signup'},
  getAppCta: {label: 'Get the mobile app', href: '/get-the-app'},
  featureOne: {
    title: 'Import from anywhere',
    description:
      "Paste a URL, photo, or notes and I'll turn it into a structured recipe.",
  },
  featureTwo: {
    title: 'Cook with confidence',
    description:
      'Scale servings, track versions, and follow step-by-step cooking mode.',
  },
  featureThree: {
    title: 'Share on your terms',
    description:
      'Keep recipes private, share unlisted links, or publish to the community.',
  },
};

export const shellConsentBannerFixture: LandingPageConsentBanner = {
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

export const eciperayInstallBannerFixture: LandingPageInstallBanner = {
  message: 'Get the Eciperay app for the best cooking experience.',
  links: [
    {label: 'Download on the App Store', href: '/get-the-app'},
    {label: 'Get it on Google Play', href: '/get-the-app'},
  ],
  onDismiss: () => {
    /* noop */
  },
};
