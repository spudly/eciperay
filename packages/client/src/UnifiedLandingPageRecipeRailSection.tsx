import type {FC, ReactNode} from 'react';
import {CenteredText, Col, DiscoveryCard, LoadingCardRow, Text} from '@spudly/ui/widgets';
import {LoadingScope} from '@spudly/ui/contexts';

import type {UnifiedLandingPageProps} from './UnifiedLandingPageTypes.js';

const LOADING_ROW_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

export type UnifiedLandingPageRecipeRailSectionProps = Pick<
  UnifiedLandingPageProps,
  'recipeRailTitle' | 'recipeRail' | 'recipeRailEmptyMessage' | 'loadingRecipeRail'
>;

/**
 * The public recipe rail of UnifiedLandingPage (#1002): public recipe
 * cards rendered through DiscoveryCard, server-ordered by the host
 * (rating-first, recency tiebreak). Internal composition only — never
 * exported from the package.
 */
export const UnifiedLandingPageRecipeRailSection: FC<
  UnifiedLandingPageRecipeRailSectionProps
> = props => {
  const {
    recipeRailTitle,
    recipeRail,
    recipeRailEmptyMessage,
    loadingRecipeRail = false,
  } = props;
  let body: ReactNode = null;
  if (loadingRecipeRail) {
    body = (
      <LoadingScope active>
        <Col gap="m">
          {LOADING_ROW_KEYS.map(key => (
            <LoadingCardRow key={key} />
          ))}
        </Col>
      </LoadingScope>
    );
  } else if (recipeRail.length === 0) {
    body = recipeRailEmptyMessage ? (
      <CenteredText>{recipeRailEmptyMessage}</CenteredText>
    ) : null;
  } else {
    body = (
      <Col gap="m">
        {recipeRail.map(item => (
          <DiscoveryCard
            key={item.id}
            title={item.title}
            imageUrl={item.imageUrl}
            href={item.href}
          />
        ))}
      </Col>
    );
  }
  return (
    <>
      <Text variant="subheading">{recipeRailTitle}</Text>
      {body}
    </>
  );
};
