import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {
  eciperayInstallBannerFixture,
  landingFixture,
  shellConsentBannerFixture,
} from './landingFixtures.js';
import {LandingPage} from './LandingPage.js';

/**
 * Stories for the migrated LandingPage (#1006, DS #1137), adapted from
 * design-system `main` beside the page copy; they run in the web host's
 * Storybook, which globs @eciperay/client stories since #1033. The four
 * DS states carry over (default, wide, consent banner, both banners)
 * because the page is a static view with story-supplied content.
 * Adaptation: the DS `dsViewport` and theme globals are DS-Storybook
 * controls with no host equivalent, so they are not carried over — Wide
 * renders unconstrained, checking the wide-web layout.
 */
const meta: Meta<typeof LandingPage> = {
  title: 'Pages/LandingPage',
  component: LandingPage,
};

export default meta;
type Story = StoryObj<typeof LandingPage>;

/**
 * The landing is a static view — one state, all content from
 * props — so a single story renders the whole page: hero, the
 * three link CTAs, and the three fixed feature cards.
 */
export const Default: Story = {
  render: () => (
    <>
      <LandingPage footer={eciperayFooterFixture} {...landingFixture} />
    </>
  ),
};

/** The same page unconstrained, for checking the wide-web layout. */
export const Wide: Story = {
  render: () => (
    <LandingPage footer={eciperayFooterFixture} {...landingFixture} />
  ),
};

/** Consent outstanding on the signed-out surface (#879): the page renders the bottom-pinned consent banner itself. */
export const WithConsentBanner: Story = {
  render: () => (
    <>
      <LandingPage
        footer={eciperayFooterFixture}
        {...landingFixture}
        consentBanner={shellConsentBannerFixture}
      />
    </>
  ),
};

/** Both banners visible (#879): the install banner pins to the top, the consent banner to the bottom. */
export const WithBanners: Story = {
  render: () => (
    <>
      <LandingPage
        footer={eciperayFooterFixture}
        {...landingFixture}
        consentBanner={shellConsentBannerFixture}
        installBanner={eciperayInstallBannerFixture}
      />
    </>
  ),
};
