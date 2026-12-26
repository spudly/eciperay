import {useState, type FC} from 'react';
import {Switch} from '@spudly/ui/widgets/form/Switch';
import {Text} from '@spudly/ui/widgets/data/Text';

import type {UnifiedLandingPageFeatureComparison} from './UnifiedLandingPageTypes.js';

export type UnifiedLandingPageShowcaseComparisonProps = {
  /** The before/after material to render. */
  comparison: UnifiedLandingPageFeatureComparison;
};

/**
 * The before/after comparison of one UnifiedLandingPage showcase (#1002
 * rework, Stephen 2026-12-04): the comparison renders through the DS
 * Switch — off shows the "before" text, on shows the "after" text.
 * Internal composition only — never exported from the package.
 */
export const UnifiedLandingPageShowcaseComparison: FC<
  UnifiedLandingPageShowcaseComparisonProps
> = ({comparison}) => {
  const [showAfter, setShowAfter] = useState(false);
  return (
    <>
      <Switch
        label={comparison.toggleLabel}
        checked={showAfter}
        onCheckedChange={setShowAfter}
      />
      <Text variant="label">
        {showAfter ? comparison.afterLabel : comparison.beforeLabel}
      </Text>
      <Text color="$textMuted">
        {showAfter ? comparison.afterText : comparison.beforeText}
      </Text>
    </>
  );
};
