import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {
  eciperayInstallBannerFixture,
  landingFixture,
  shellConsentBannerFixture,
} from './landingFixtures.js';
import {LandingPage} from './LandingPage.js';

/**
 * Stories for the migrated LandingPage (#1006, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/LandingPage.stories.tsx) beside the page
 * copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there
 * (#1033). The DS stories' four states carry over — the
 * default landing, the wide rendering, the consent banner, and
 * both banners — because the page is a static view: all
 * content is story-supplied data, exactly as a host supplies
 * it.
 *
 * Adaptation: the DS Wide story's `dsViewport` parameter is a
 * DS-Storybook viewport control with no host equivalent, so it
 * is not carried over — the Wide story renders the same page
 * unconstrained, which is what checks the wide-web layout (the
 * CTA row in one row, the three feature cards sharing a row at
 * their 260px basis). The DS stories' theme global is likewise
 * a DS-Storybook control; the host Storybook supplies its own
 * theme handling.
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
