import type {FC} from 'react';
import {useWindowDimensions} from 'react-native';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Card} from '@spudly/ui/widgets/layout/Card';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {Text} from '@spudly/ui/widgets/data/Text';
import {Thumbnail} from '@spudly/ui/widgets/data/Thumbnail';

import {UnifiedLandingPageShowcaseComparison} from './UnifiedLandingPageShowcaseComparison.js';
import {UnifiedLandingPageShowcaseExamples} from './UnifiedLandingPageShowcaseExamples.js';
import type {
  UnifiedLandingPageFeature,
  UnifiedLandingPageFeatureImageSide,
} from './UnifiedLandingPageTypes.js';

export type UnifiedLandingPageShowcaseProps = {
  /** The feature this section pitches. */
  feature: UnifiedLandingPageFeature;
  /** The side the section assigned this showcase's image. */
  imageSide?: UnifiedLandingPageFeatureImageSide;
};

/**
 * One feature showcase of UnifiedLandingPage (#1002 rework, Stephen
 * 2026-12-04): each feature renders as a photo-forward section with a
 * full pitch, concrete usage examples, and its real entry point.
 */
/**
 * Layout (Stephen's 2026-12-04 review, corrected 2026-12-05): at desktop
 * widths the photo renders to the SIDE of the copy; below the tablet
 * breakpoint the row stacks — the photo full-width ON TOP of the copy.
 * The CTA is a primary button. Internal composition only — never
 * exported from the package.
 */
export const UnifiedLandingPageShowcase: FC<
  UnifiedLandingPageShowcaseProps
> = ({feature, imageSide}) => {
  const {width: windowWidth} = useWindowDimensions();
  const stacked = windowWidth > 0 && windowWidth < 768;
  const side = feature.imageSide ?? imageSide ?? 'left';
  const image = feature.imageUrl ? (
    <Col grow shrink>
      <Thumbnail
        src={feature.imageUrl}
        variant="hero"
        {...(feature.imageAlt ? {accessibilityLabel: feature.imageAlt} : {})}
      />
    </Col>
  ) : null;
  const copy = (
    <Col gap="m" grow shrink>
      <Text variant="subheading">{feature.title}</Text>
      <Text color="$textMuted">{feature.description}</Text>
      {feature.detail ? <Text color="$textMuted">{feature.detail}</Text> : null}
      <Button href={feature.href} variant="primary">
        {feature.ctaLabel}
      </Button>
    </Col>
  );
  return (
    <Card>
      {stacked ? (
        <Col gap="l">
          {image}
          {copy}
        </Col>
      ) : (
        <Row gap="l" top>
          {side === 'left' ? (
            <>
              {image}
              {copy}
            </>
          ) : (
            <>
              {copy}
              {image}
            </>
          )}
        </Row>
      )}
      {feature.examples && feature.examples.length > 0 ? (
        <UnifiedLandingPageShowcaseExamples
          {...(feature.examplesTitle ? {title: feature.examplesTitle} : {})}
          featureTitle={feature.title}
          examples={feature.examples}
        />
      ) : null}
      {feature.comparison ? (
        <UnifiedLandingPageShowcaseComparison comparison={feature.comparison} />
      ) : null}
    </Card>
  );
};
