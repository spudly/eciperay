import type {FC} from 'react';
import {LandingPage as LandingPageView} from '@spudly/ui/pages';
import type {LandingPageProps} from '@spudly/ui/pages';

// Every DS page type is re-exported here so the host modules
// that consume them — the page's dedicated test, the story
// fixtures, and the stories — take them from @eciperay/client
// instead of @spudly/ui directly.
export type {LandingPageConsentBanner, LandingPageCta, LandingPageFeature, LandingPageInstallBanner, LandingPageProps} from '@spudly/ui/pages';

/**
 * LandingPage (#1006, DS #1137 migration): the signed-out marketing landing — hero headline
 * and subtitle, three link CTAs (discover / sign up / get the app, as real anchors), three
 * fixed feature cards, and consent / install banners from host-supplied data (#879).
 * Its ONLY host module (Stephen, 2026-12-09) in @eciperay/client (#1033), with fixtures,
 * stories, and test beside it; no host route renders it yet (web `/` is the unified landing
 * since #832; native never had a consumer — the HomePage (#1001) disposition). Per
 * AddRecipeMenuPage (#992) / FeedbackPage (#1000), its DS widgets are not package exports,
 * so it delegates to the DS-exported view, passing props through and re-exporting its types.
 */
export const LandingPage: FC<LandingPageProps> = props => {
  return <LandingPageView {...props} />;
};
