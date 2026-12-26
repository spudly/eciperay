import type {FC} from 'react';
import type {BigFooterData} from '@spudly/ui/widgets/content/BigFooter';
import {BigFooterShell} from '@spudly/ui/widgets/content/BigFooter';
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {LoadingActionCardRow} from '@spudly/ui/widgets/feedback/LoadingActionCardRow';
import {PinnedHeaderShell} from '@spudly/ui/widgets/layout/PinnedHeaderShell';
import {ScreenContainer} from '@spudly/ui/widgets/layout/ScreenContainer';
import {Tabs} from '@spudly/ui/widgets/actions/Tabs';
import {Text} from '@spudly/ui/widgets/data/Text';
import {TextActionCardRow} from '@spudly/ui/widgets/content/TextActionCardRow';
import {EmptyState} from '@spudly/ui/views/shared/EmptyState';
import {LoadingScope} from '@spudly/ui/contexts/LoadingScope';

import {
  MealsHubPlansSection,
  type MealPlansPageItem,
} from './MealsHubPlansSection.js';

/**
 * MealsHubPage (#1014, DS #1137 migration): the meals hub's view layer and its
 * ONLY host module (Stephen, 2026-12-09: one host copy per migrated page) — the
 * full implementation is copied from the DS page source into @eciperay/client
 * (host-copy tranche 1) so the DS original can be deleted (the migration's step
 * 5) and page changes no longer wait on a DS release. The hosts keep their
 * meals/plans queries, delete mutations, active-tab state, and navigation.
 */

export type {MealPlansPageItem} from './MealsHubPlansSection.js';

/**
 * MealsHubPage (#125, B3b): the meals hub — the split view half of Eciperay's
 * `MealsHubView` (the B2 audit's page-view disposition; the audit assigns the
 * hub to B3b). The app screen keeps the meals/plans queries, the delete
 * mutations, the active-tab state, and navigation; this view renders both tabs
 * and reports intents.
 *
 * The composition is the app view's, unchanged — including
 */
/**
 * Its documented constraint: the hub chrome (the "Meals" heading and the tab
 * bar) is pinned above both tabs, and the plans tab renders its plan list as
 * its root under that chrome, never nested inside a scrolling container (a
 * same-direction ScrollView inside the hub's scroll content would capture the
 * list region's gestures on Android without scrolling the hub — the
 * nested-shell failure behind #188). The meals tab scrolls in its own
 */
/**
 * ScreenContainer with the chrome inside, as the app view renders it.
 *
 * The plans list was the standalone MealPlansPage until #1145 removed that page
 * as genuinely unused (no host imported the component; hosts reach the plans
 * only through this hub). Its rendering lives in MealsHubPlansSection, composed
 * in the plans branch
 */
/**
 * Below, unchanged, and its item type survives as MealPlansPageItem (defined
 * with that section and re-exported here).
 *
 * The boundary is pre-composed strings throughout (the sibling pages'
 * precedent): each meal row's `subtitle` (member count with its pluralization
 * plus the nutrition summary) and each plan's subtitle (entry
 */
/**
 * Count, date range, nutrition) are composed app-side from the app's
 * formatters; the view only renders them. The tab switch is reported as an
 * intent (`onSelectTab`) — the active tab is the screen's state, as today.
 *
 * States: while `loading`, the active tab's list region renders skeleton rows
 * (#278, tranche 4 — the centered-Spinner pattern is deleted): the hub chrome
 * and the create action
 */
/**
 * Stay rendered, the meals tab renders exactly 3 dummy rows in the
 * TextActionCardRow shape (title/subtitle bones in an elevated card, Delete
 * kept as an inert ghost skeleton Button — a ghost Button skeletonizes as a
 * text bone inside the loading scope), and an empty meals list renders the DS
 * EmptyState with the app's message. The plans tab's list skeletonizes the same
 * way (exactly 3 dummy CardRows).
 */
/**
 * Footer ownership (#410, adjusted on PR #413 review): the hub owns the footer
 * on BOTH tabs. On the plans tab the BigFooterShell encloses the
 * PinnedHeaderShell (header plus the plans list) so the shell's viewport
 * minimum spans the full pinned layout, and the plans list's own footer-less
 * BigFooterShell renders inside it. On web its list grows in document flow
 * inside the hub's shell (#705); on native it keeps its bounded scroll region
 * inside the hub's shell.
 */
/**
 * De-styled for #119: the page composes DS components only. The chrome is a Col
 * at gap xxl (the "Meals" title in Text's `title` variant over the tab bar); on
 * the meals tab the whole screen stacks in a Col at gap xxl inside the
 * ScreenContainer, and each meal renders through the generic TextActionCardRow
 * — its text block the meal's link, its trailing Delete the #248 action (a
 * ghost Button, #464) — stacked in
 */
/**
 * A Col at gap s, so row separation is the stack's 8px card rhythm (the plans
 * tab's own rhythm) instead of a per-row bottom padding. On the plans tab the
 * pinned chrome and the self-scrolling plans list compose through
 * PinnedHeaderShell, which owns the shell's background and header inset.
 */

export type MealsHubPageTab = 'meals' | 'plans';

export type MealsHubPageMeal = {
  id: string;
  /**
   * The meal's destination (#248's navigation rule: the row navigates, so it is
   * a link): the host composes it from the meal id. The row's text block
   * renders as a link carrying this href.
   */
  href: string;
  title: string;
  /** Pre-composed meta line ("2 recipes · 1,240 cal"). */
  subtitle: string;
};

export type MealsHubPageProps = {
  /**
   * The page footer data (#410): one footer object supplied by the host; see
   * BigFooter.
   */
  footer?: BigFooterData;
  /** The currently selected hub tab; the page renders that tab's list. */
  activeTab: MealsHubPageTab;
  /** Reports the tab the user selected so the host can update `activeTab`. */
  onSelectTab: (tab: MealsHubPageTab) => void;
  /** The user's meals to list on the meals tab, in display order. */
  meals: MealsHubPageMeal[];
  /** The user's meal plans to list on the plans tab, in display order. */
  plans: MealPlansPageItem[];
  /**
   * Whether the hub's data is still loading; while true, the lists render
   * skeleton rows.
   */
  loading: boolean;
  /**
   * The create destinations (#248: both create actions navigate, so they cross
   * as hrefs, not press callbacks).
   */
  createMealHref: string;
  /**
   * The create-plan destination (#248: navigation crosses as an href, composed
   * by the host from its routes).
   */
  createPlanHref: string;
  /** Deletes the meal with this id; the host performs the mutation. */
  onDeleteMeal: (mealId: string) => void;
  /** Deletes the meal plan with this id; the host performs the mutation. */
  onDeletePlan: (planId: string) => void;
};

// The dummy skeleton rows for the loading meals list (#278):
// exactly 3, from a frozen module-level constant — never
// generated per render (the CheckboxSelectList convention).
const LOADING_MEAL_KEYS = ['loading-1', 'loading-2', 'loading-3'] as const;

/**
 * The hub's fixed copy, hard-coded in the DS source and carried with the copy
 * (the MealDetailPage precedent): the heading and the create action's label.
 */
const pageCopy = {
  heading: 'Meals',
  createMealLabel: 'New meal',
  deleteLabel: 'Delete',
  emptyMealsTitle: 'No meals yet.',
};

export const MealsHubPage: FC<MealsHubPageProps> = ({
  activeTab,
  onSelectTab,
  meals,
  plans,
  loading,
  createMealHref,
  createPlanHref,
  onDeleteMeal,
  onDeletePlan,
  footer,
}) => {
  const hubChrome = (
    <>
      <Text variant="title">{pageCopy.heading}</Text>
      <Tabs
        tabs={[
          {value: 'meals', label: 'Meals'},
          {value: 'plans', label: 'Meal plans'},
        ]}
        value={activeTab}
        onValueChange={value => {
          onSelectTab(value as MealsHubPageTab);
        }}
      />
    </>
  );

  if (activeTab === 'plans') {
    // Footer ownership sits at the hub level on this tab
    // (CodeRabbit review, PR #413): the footer shell encloses
    // BOTH the pinned header and the plans content, so its
    // viewport-height minimum is measured against the full
    // pinned layout. When the plans list owned a footer shell
    // inside PinnedHeaderShell instead, the shell started below
    // the header and its 100dvh minimum pushed the footer's bottom
    // edge about one header height below the viewport bottom

    // on a short plan list. The plans list therefore receives
    // NO footer here: its own footer-less shell is just
    // the growing column — on web its content grows in document
    // flow under the header inside the hub's shell (#705: the
    // PinnedHeaderShell root is a growing column on web, so the
    // hub footer lands below the last plan card); on native its
    // ScreenContainer keeps the bounded scroll region under the
    // header — exactly one footer renders on this tab.

    // Native scroll ownership (PR #556 review): the hub shell is in
    // "content" mode — a bounded frame with NO ScrollView — so
    // the plans list's own shell ScrollView is the plans tab's
    // single native scroller and the pinned header stays
    // outside it (PinnedHeaderShell holds it above the content
    // region). Two default shells here rendered two nested
    // ScrollViews on native.

    // The plan list is the former MealPlansPage's rendering,
    // composed here through MealsHubPlansSection (see that
    // module for the list's own contract).
    return (
      <BigFooterShell
        footer={footer}
        scrollMode="content"
      >
        <PinnedHeaderShell header={<Col gap="xxl">{hubChrome}</Col>}>
          <MealsHubPlansSection
            plans={plans}
            loading={loading}
            createPlanHref={createPlanHref}
            onDeletePlan={onDeletePlan}
          />
        </PinnedHeaderShell>
      </BigFooterShell>
    );
  }

  return (
    <BigFooterShell footer={footer}>
      <ScreenContainer>
        <Col gap="xxl">
          {hubChrome}
          <Button
            variant="primary"
            accessibilityLabel="New meal"
            href={createMealHref}
          >
            {pageCopy.createMealLabel}
          </Button>
          {loading ? (
            <LoadingScope active>
              <Col gap="s">
                {LOADING_MEAL_KEYS.map(key => (
                  <LoadingActionCardRow
                    key={key}
                    accessibilityLabel="Delete meal"
                  >
                    {pageCopy.deleteLabel}
                  </LoadingActionCardRow>
                ))}
              </Col>
            </LoadingScope>
          ) : meals.length === 0 ? (
            <EmptyState title={pageCopy.emptyMealsTitle} />
          ) : (
            <Col gap="s">
              {meals.map(meal => (
                <TextActionCardRow
                  key={meal.id}
                  title={meal.title}
                  subtitle={meal.subtitle}
                  href={meal.href}
                  actionLabel="Delete"
                  onActionPress={() => {
                    onDeleteMeal(meal.id);
                  }}
                />
              ))}
            </Col>
          )}
        </Col>
      </ScreenContainer>
    </BigFooterShell>
  );
};
