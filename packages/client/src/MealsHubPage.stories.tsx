/* eslint-disable max-lines -- single component's story catalog is one cohesive demo unit; splitting it across files would scatter the stories Chromatic and reviewers browse together (#902 T4) */
import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState, type FC} from 'react';

import {eciperayFooterFixture} from './feedbackFixtures.js';
import {mealsHubFixture} from './mealsHubFixtures.js';
import {MealsHubPage, type MealsHubPageTab} from './MealsHubPage.js';

/**
 * Stories for the migrated MealsHubPage (#1014, DS #1137), adapted from
 * spudly/design-system `main` (src/pages/eciperay/MealsHubPage.stories.tsx)
 * beside the page copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there (#1033).
 */
/**
 * The DS stories carry over — Default, PlansTab, PlansTabLongListNarrow,
 * PlansTabLongListNarrowLoading, Empty, Loading — because the page is fully
 * controlled: the active tab is held by the story, as the app screen holds it,
 * and the meals, plans, and delete actions are story-supplied data and bare
 * intents.
 */
/**
 * Adaptations: the DS theme global is dropped (host stories carry no theme
 * global); the footer fixture is the host's existing copy in feedbackFixtures
 * (#1000); the fixtures come from the host's mealsHubFixtures copy; and the
 * DS-internal dsViewportWidth capture parameter on the long-list stories has no
 * host equivalent and is dropped (the stories still render the long list).
 */
/**
 * The DS LoadingOverlay story, which composes the DS-internal
 * SkeletonOverlayFrame to verify the skeleton reproduces the loaded shape, has
 * no host equivalent and is not carried over — the Loading story below covers
 * the skeleton state (the HomePage #1001 / TagsPage #1021 precedent).
 */
const meta: Meta<typeof MealsHubPage> = {
  title: 'Pages/MealsHubPage',
  component: MealsHubPage,
};

export default meta;
type Story = StoryObj<typeof MealsHubPage>;

const noop = () => {
  /* noop */
};

type HubProps = {initialTab: MealsHubPageTab};

const Hub: FC<HubProps> = ({initialTab}) => {
  const [activeTab, setActiveTab] = useState<MealsHubPageTab>(initialTab);
  return (
    <MealsHubPage
      footer={eciperayFooterFixture}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      meals={mealsHubFixture.meals}
      plans={mealsHubFixture.plans}
      loading={false}
      createMealHref="/meals/new"
      createPlanHref="/meal-plans/new"
      onDeleteMeal={noop}
      onDeletePlan={noop}
    />
  );
};

export const Default: Story = {
  render: () => <Hub initialTab="meals" />,
};

export const PlansTab: Story = {
  render: () => <Hub initialTab="plans" />,
};

// #705 regression coverage: a long plan list at narrow
// width — the footer must land below the last plan card,
// never mid-list. (The DS story pinned the capture width
// via the DS-internal dsViewportWidth parameter, dropped
// here per the header note.)
const LONG_PLANS = Array.from({length: 12}, (_, i) => ({
  id: `long-plan-${i + 1}`,
  href: `/meal-plans/long-plan-${i + 1}`,
  title: `Meal plan ${i + 1}`,
  subtitle: '7 entries · 2026-11-02 – 2026-11-08',
}));

export const PlansTabLongListNarrow: Story = {
  render: () => (
    <MealsHubPage
      footer={eciperayFooterFixture}
      activeTab="plans"
      onSelectTab={noop}
      meals={mealsHubFixture.meals}
      plans={LONG_PLANS}
      loading={false}
      createMealHref="/meals/new"
      createPlanHref="/meal-plans/new"
      onDeleteMeal={noop}
      onDeletePlan={noop}
    />
  ),
};

export const PlansTabLongListNarrowLoading: Story = {
  render: () => (
    <MealsHubPage
      footer={eciperayFooterFixture}
      activeTab="plans"
      onSelectTab={noop}
      meals={mealsHubFixture.meals}
      plans={LONG_PLANS}
      loading
      createMealHref="/meals/new"
      createPlanHref="/meal-plans/new"
      onDeleteMeal={noop}
      onDeletePlan={noop}
    />
  ),
};

export const Empty: Story = {
  render: () => (
    <MealsHubPage
      footer={eciperayFooterFixture}
      activeTab="meals"
      onSelectTab={noop}
      meals={[]}
      plans={[]}
      loading={false}
      createMealHref="/meals/new"
      createPlanHref="/meal-plans/new"
      onDeleteMeal={noop}
      onDeletePlan={noop}
    />
  ),
};

export const Loading: Story = {
  render: () => (
    <MealsHubPage
      footer={eciperayFooterFixture}
      activeTab="meals"
      onSelectTab={noop}
      meals={[]}
      plans={[]}
      loading
      createMealHref="/meals/new"
      createPlanHref="/meal-plans/new"
      onDeleteMeal={noop}
      onDeletePlan={noop}
    />
  ),
};
