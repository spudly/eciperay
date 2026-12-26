import type {FC} from 'react';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Text} from '@spudly/ui/widgets/data/Text';

import {UnifiedLandingPageShowcase} from './UnifiedLandingPageShowcase.js';
import type {UnifiedLandingPageProps} from './UnifiedLandingPageTypes.js';

export type UnifiedLandingPageFeaturesSectionProps = Pick<
  UnifiedLandingPageProps,
  'featuresTitle' | 'features'
>;

/**
 * The feature showcases of UnifiedLandingPage (#1002): the page's
 * `features` array rendered in array order, one photo-forward showcase
 * per feature. Showcase images alternate sides down the page — left,
 * right, left — unless a feature sets its own `imageSide`. Internal
 * composition only — never exported from the package.
 */
export const UnifiedLandingPageFeaturesSection: FC<
  UnifiedLandingPageFeaturesSectionProps
> = props => {
  return (
    <>
      <Text variant="subheading">{props.featuresTitle}</Text>
      <Col gap="xl">
        {props.features.map((feature, index) => (
          <UnifiedLandingPageShowcase
            key={feature.title}
            feature={feature}
            imageSide={index % 2 === 0 ? 'left' : 'right'}
          />
        ))}
      </Col>
    </>
  );
};
