import type {FC} from 'react';
import {Text} from '@spudly/ui/widgets/data/Text';

import {UnifiedLandingPageExamplesCarousel} from './UnifiedLandingPageExamplesCarousel.js';
import type {UnifiedLandingPageFeatureExample} from './UnifiedLandingPageTypes.js';

export type UnifiedLandingPageShowcaseExamplesProps = {
  /** Heading above the examples carousel; absent, no heading renders. */
  title?: string;
  /** The owning feature's title: the carousel's fallback accessible name. */
  featureTitle: string;
  /** The examples to show in the carousel, one slide per example. */
  examples: UnifiedLandingPageFeatureExample[];
};

/**
 * The usage examples of one UnifiedLandingPage showcase: examples render
 * through the showcase carousel (one slide per example). Internal
 * composition only — never exported from the package.
 */
export const UnifiedLandingPageShowcaseExamples: FC<
  UnifiedLandingPageShowcaseExamplesProps
> = ({title, featureTitle, examples}) => {
  if (examples.length === 0) return null;
  return (
    <>
      {title ? <Text variant="label">{title}</Text> : null}
      <UnifiedLandingPageExamplesCarousel
        label={title ?? featureTitle}
        examples={examples}
      />
    </>
  );
};
