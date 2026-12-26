import type {FC} from 'react';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {ConsentBannerView} from '@spudly/ui/views/shared/ConsentBannerView';
import {InstallBannerView} from '@spudly/ui/views/shared/InstallBannerView';

import {UnifiedLandingPageFeaturesSection} from './UnifiedLandingPageFeaturesSection.js';
import {UnifiedLandingPageGuestLead} from './UnifiedLandingPageGuestLead.js';
import {UnifiedLandingPageRecipeRailSection} from './UnifiedLandingPageRecipeRailSection.js';
import {UnifiedLandingPageSignedInLead} from './UnifiedLandingPageSignedInLead.js';
import type {UnifiedLandingPageProps} from './UnifiedLandingPageTypes.js';

export type {
  UnifiedLandingPageConsentBanner,
  UnifiedLandingPageCta,
  UnifiedLandingPageFeature,
  UnifiedLandingPageFeatureComparison,
  UnifiedLandingPageFeatureExample,
  UnifiedLandingPageFeatureImageSide,
  UnifiedLandingPageInstallBanner,
  UnifiedLandingPageMealPlan,
  UnifiedLandingPageMealPlanEntry,
  UnifiedLandingPageProps,
  UnifiedLandingPageRecipeRailItem,
} from './UnifiedLandingPageTypes.js';

/**
 * UnifiedLandingPage (#1022, DS #1137 migration): ONE page component for
 * Eciperay's `/` surface whose content varies by auth state, and its ONLY
 * host module — the full implementation is copied from the DS page source
 * into @eciperay/client (host-copy tranche 2), with its lead, rail, and
 * feature sections as internal modules beside it, so the DS original can
 * be deleted and page changes no longer wait on a DS release.
 */
/**
 * UnifiedLandingPage (#1002, companion to eciperay#832): both variants are
 * plain prop-driven compositions, so the page is SSR-renderable for guests
 * and signed-in users alike.
 */
/**
 * Lead slot (auth-variant): guest gets the hero with sign-in / sign-up
 * CTAs; signed-in gets the personalized lead — today's meal plan and the
 * user's recent recipes.
 */
/**
 * Shared sections (both variants, after the lead): the public recipe rail
 * and the feature showcases, passed as ONE `features` array prop and
 * rendered in array order.
 */
/**
 * Banners/footer keep the LandingPage conventions (#879): consent/install
 * banner state crosses as data and BigFooter data crosses as one footer
 * object. The page composes DS components only (#119).
 */
export const UnifiedLandingPage: FC<UnifiedLandingPageProps> = props => {
  const {footer, consentBanner, installBanner, variant} = props;
  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer>
        <Col gap="xxl">
          {installBanner ? (
            <InstallBannerView {...installBanner} pinning="flow" />
          ) : null}
          {variant === 'guest' ? (
            <UnifiedLandingPageGuestLead {...props} />
          ) : (
            <UnifiedLandingPageSignedInLead {...props} />
          )}
          <UnifiedLandingPageRecipeRailSection {...props} />
          <UnifiedLandingPageFeaturesSection {...props} />
          {consentBanner ? <ConsentBannerView {...consentBanner} /> : null}
        </Col>
      </ScreenContainer>
    </BigFooterShell>
  );
};
