import type {FC} from 'react';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {CardRow} from '@spudly/ui/widgets/layout/CardRow';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Text} from '@spudly/ui/widgets/data/Text';
import {EmptyState} from '@spudly/ui/views/shared/EmptyState';

/**
 * MealsHubPlansSection (#1014, DS #1137 migration): the meals hub's plans-tab
 * section, copied from the DS page source into @eciperay/client with
 * MealsHubPage (host-copy tranche 1) — it serves only that page, so it travels
 * with it as an internal module and is not a package export.
 */

/**
 * One meal plan row's view-model on the plans tab. The app formats `subtitle`
 * (its meta line — entry count · date range · nutrition); the view only renders
 * it. This was MealPlansPage's item type until #1145 removed that page; it
 * lives here now, beside its only consumer.
 */
export type MealPlansPageItem = {
  id: string;
  /**
   * The plan's destination (#248's navigation rule: the row navigates, so it is
   * a link): the host composes it from the plan id. The row renders as a link
   * carrying this href.
   */
  href: string;
  title: string;
  subtitle?: string;
};

export type MealsHubPlansSectionProps = {
  /** The user's meal plans to list, in display order. */
  plans: MealPlansPageItem[];
  /**
   * Whether the hub's data is still loading; while true, the list renders
   * skeleton rows.
   */
  loading: boolean;
  /**
   * The create-plan destination (#248: navigation crosses as an href, composed
   * by the host from its routes).
   */
  createPlanHref: string;
  /** Deletes the meal plan with this id; the host performs the mutation. */
  onDeletePlan: (planId: string) => void;
};

// The dummy skeleton rows for the loading plans list (#278):
// exactly 3, from a frozen module-level constant — never
// generated per render (the CheckboxSelectList convention).
const LOADING_PLAN_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

/**
 * The section's fixed copy, hard-coded in the DS source and carried with the
 * copy (the MealDetailPage precedent): the heading, the create action, the
 * loading rows' dummy title/subtitle, and the empty state's title.
 */
const pageCopy = {
  heading: 'Meal plans',
  createLabel: 'New meal plan',
  loadingPlanTitle: 'Meal plan',
  loadingPlanSubtitle: 'Meal plan details',
  emptyTitle: 'No meal plans yet.',
};

/**
 * The plans-tab list of MealsHubPage: the former MealPlansPage's rendering,
 * inlined into the hub at that page's removal (#1145) and split into its own
 * module so MealsHubPage stays under the max-lines limit. The "Meal plans"
 * heading at level 2 (the hub's "Meals" title is the composed screen's one
 * level-1 heading, #263), the create action, and the CardRow list — loading
 * skeletonizes the list region with exactly 3 dummy CardRows (#278), and an
 */
/**
 * Empty list renders the EmptyState. The section renders inside its own
 * footer-less BigFooterShell: the hub owns the footer on this tab (see
 * MealsHubPage). Internal composition only — never exported from the package.
 */
export const MealsHubPlansSection: FC<MealsHubPlansSectionProps> = ({
  plans,
  loading,
  createPlanHref,
  onDeletePlan,
}) => {
  return (
    <BigFooterShell>
      <ScreenContainer>
        <Text
          variant="heading"
          aria-level={2}
        >
          {pageCopy.heading}
        </Text>
        <Button href={createPlanHref}>{pageCopy.createLabel}</Button>
        {loading ? (
          <Col gap="s">
            {LOADING_PLAN_KEYS.map(key => (
              <CardRow
                key={key}
                title={pageCopy.loadingPlanTitle}
                subtitle={pageCopy.loadingPlanSubtitle}
                /* v8 ignore start -- never fires: the loading CardRow renders inert (its loading state disables the press), so no press can reach this handler */
                onPress={() => {
                  /* noop */
                }}
                /* v8 ignore stop */
                loading
                actionLabel="Delete"
                actionTone="danger"
                /* v8 ignore start -- never fires: the loading CardRow's action renders inert in its loading state, so no press can reach this handler */
                onActionPress={() => {
                  /* noop */
                }}
                /* v8 ignore stop */
              />
            ))}
          </Col>
        ) : plans.length === 0 ? (
          <EmptyState title={pageCopy.emptyTitle} />
        ) : (
          <Col gap="s">
            {plans.map(plan => (
              <CardRow
                key={plan.id}
                title={plan.title}
                {...(plan.subtitle ? {subtitle: plan.subtitle} : {})}
                href={plan.href}
                actionLabel="Delete"
                actionTone="danger"
                onActionPress={() => {
                  onDeletePlan(plan.id);
                }}
              />
            ))}
          </Col>
        )}
      </ScreenContainer>
    </BigFooterShell>
  );
};
