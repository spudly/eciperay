import type {Meta, StoryObj} from '@storybook/react-vite';

import {MealsHubPlansSection} from './MealsHubPlansSection.js';

/**
 * Stories for MealsHubPlansSection (#1128 tranche 2 backfill): the
 * meals hub's plans-tab list — heading, create action, and the plan
 * rows, with loading skeletons and an empty state. They run in the
 * web host's Storybook, which globs @eciperay/client stories since
 * #1033.
 */
const meta: Meta<typeof MealsHubPlansSection> = {
  title: 'Sections/MealsHubPlansSection',
  component: MealsHubPlansSection,
};

export default meta;
type Story = StoryObj<typeof MealsHubPlansSection>;

const noop = () => {
  /* noop */
};

export const WithPlans: Story = {
  args: {
    plans: [
      {
        id: 'plan-1',
        href: '/meals/plans/plan-1',
        title: 'Weeknight plan',
        subtitle: '5 entries · Dec 14 – Dec 20',
      },
      {
        id: 'plan-2',
        href: '/meals/plans/plan-2',
        title: 'Holiday baking',
        subtitle: '3 entries · Dec 23 – Dec 25',
      },
    ],
    loading: false,
    createPlanHref: '/meals/plans/new',
    onDeletePlan: noop,
  },
};

export const Empty: Story = {
  args: {
    plans: [],
    loading: false,
    createPlanHref: '/meals/plans/new',
    onDeletePlan: noop,
  },
};

export const Loading: Story = {
  args: {
    plans: [],
    loading: true,
    createPlanHref: '/meals/plans/new',
    onDeletePlan: noop,
  },
};
