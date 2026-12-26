import type {FC} from 'react';
import {CenteredText} from '@spudly/ui/widgets/content/CenteredText';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {LoadingCardRow} from '@spudly/ui/widgets/feedback/LoadingCardRow';
import {RatingForm} from '@spudly/ui/widgets/form/RatingForm';
import {Text} from '@spudly/ui/widgets/data/Text';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';
import {RecipeRow} from '@spudly/ui/pages/shared/recipeRow';

import type {UnifiedLandingPageProps} from './UnifiedLandingPageTypes.js';

const LOADING_ROW_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

export type UnifiedLandingPageSignedInLeadProps = Pick<
  UnifiedLandingPageProps,
  | 'title'
  | 'subtitle'
  | 'todaysMealPlanTitle'
  | 'todaysMealPlan'
  | 'recentTitle'
  | 'recentRecipes'
  | 'recentEmptyMessage'
  | 'onLogCookPress'
  | 'cookLogForm'
  | 'loadingRecent'
>;

/**
 * The signed-in lead of UnifiedLandingPage (#1002) — the personalized
 * lead: a title/subtitle, today's meal plan, and the user's recent
 * recipes (the HomePage row data + cook-log form contract, rendered
 * through the shared RecipeRow exactly as HomePage renders it,
 * #657/#930). RecipeRow is genuinely reused across pages, so per the
 * migration's step 2 it stays behind the @spudly/ui root export.
 * Internal composition only — never exported from the package.
 */
export const UnifiedLandingPageSignedInLead: FC<
  UnifiedLandingPageSignedInLeadProps
> = props => {
  return (
    <>
      <Text variant="heading">{props.title}</Text>
      {props.subtitle ? (
        <CenteredText muted>{props.subtitle}</CenteredText>
      ) : null}
      {props.todaysMealPlan ? (
        <>
          <Text variant="subheading">{props.todaysMealPlanTitle}</Text>
          <Text color="$textMuted">{props.todaysMealPlan.planTitle}</Text>
          <Col gap="m">
            {props.todaysMealPlan.entries.map(entry => (
              <RecipeRow
                key={entry.id}
                item={{
                  id: entry.id,
                  href: entry.href,
                  title: entry.title,
                  ...(entry.subtitle ? {subtitle: entry.subtitle} : {}),
                  canLogCook: false,
                }}
              />
            ))}
          </Col>
        </>
      ) : null}
      <Text variant="subheading">{props.recentTitle}</Text>
      {props.loadingRecent ? (
        <LoadingScope active>
          <Col gap="m">
            {LOADING_ROW_KEYS.map(key => (
              <LoadingCardRow key={key} />
            ))}
          </Col>
        </LoadingScope>
      ) : !props.recentRecipes || props.recentRecipes.length === 0 ? (
        <CenteredText>{props.recentEmptyMessage}</CenteredText>
      ) : (
        <Col gap="m">
          {props.recentRecipes.map(recipe => {
            const accessory =
              props.cookLogForm?.recipeId === recipe.id ? (
                <RatingForm
                  variant="light"
                  onSubmit={props.cookLogForm.onSubmit}
                  onSkip={props.cookLogForm.onSkip}
                  isPending={props.cookLogForm.isPending}
                  title={props.cookLogForm.title}
                  notesPlaceholder={props.cookLogForm.notesPlaceholder}
                  secondaryLabel={props.cookLogForm.secondaryLabel}
                />
              ) : null;
            return (
              <RecipeRow
                key={recipe.id}
                item={recipe}
                onLogCookPress={props.onLogCookPress}
                accessory={accessory}
              />
            );
          })}
        </Col>
      )}
    </>
  );
};
