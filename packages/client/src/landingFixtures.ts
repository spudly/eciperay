import type {
  LandingPageConsentBanner,
  LandingPageInstallBanner,
  LandingPageProps,
} from './LandingPage.js';

/**
 * Story/test fixtures for the migrated LandingPage (#1006), copied
 * from design-system `main`: the landing fixture mirrors the client's
 * landingCopy constants and the CTA shape the web host passes
 * (Discover/Sign up routes plus the mobile-app install link); the
 * consent and install banner fixtures are host-passed copy. The
 * install href is a same-shaped stand-in (fixtures ban URL literals
 * so screenshots stay deterministic); hrefs are root-relative.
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
    {label: 'Download on the App Store', href: '/app-store'},
    {label: 'Get it on Google Play', href: '/google-play'},
  ],
  onDismiss: () => {
    /* noop */
  },
};
