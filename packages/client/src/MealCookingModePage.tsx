import {MealCookingModePage as MealCookingModePageView} from '@spudly/ui/pages';
import type {MealCookingModePageProps} from '@spudly/ui/pages';
import type {FC} from 'react';

// Every DS page type is re-exported here so the host modules
// that consume them — native's MealCookingModeScreen, the
// page's dedicated test, the story fixtures, and the stories —
// take them from @eciperay/client instead of @spudly/ui
// directly.
export type {MealCookingModePageErrorProps, MealCookingModePageIngredients, MealCookingModePageProps, MealCookingModePageReadyProps, MealCookingModePageStep} from '@spudly/ui/pages';

/**
 * MealCookingModePage (#1009, DS #1137): cooking mode view — controlled step progression
 * through combined cook-plan steps (view-models, `stepIndex`, prev/next/done callbacks),
 * per-step scaled-ingredients panel (#919), error state (#338) on query failure. Its ONLY
 * host module (Stephen, 2026-12-09) in @eciperay/client, fixtures/stories/test beside it;
 * web route + native MealCookingModeScreen render it; hosts keep data/step state/navigation.
 * Per FeedbackPage (#1000)/HomePage (#1001), DS widgets aren't package exports, so it
 * delegates to the DS view, passing props through, re-exporting types.
 */
export const MealCookingModePage: FC<MealCookingModePageProps> = (props) => {
  return <MealCookingModePageView {...props} />;
};
