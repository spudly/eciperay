import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {mealsHubFixture} from './mealsHubFixtures.js';
import {MealsHubPage, type MealsHubPageProps} from './MealsHubPage.js';

const noop = () => {
  /* noop */
};

const baseProps: MealsHubPageProps = {
  activeTab: 'meals',
  onSelectTab: noop,
  meals: mealsHubFixture.meals,
  plans: mealsHubFixture.plans,
  loading: false,
  createMealHref: '/meals/new',
  createPlanHref: '/meal-plans/new',
  onDeleteMeal: noop,
  onDeletePlan: noop,
};

// Dedicated tests for the migrated MealsHubPage host module (#1014, DS #1137;
// the DS page's coverage is its manual test steps, MealsHubPage.test.steps.md
// case 2, plus the DS skeleton test in skeletonLoading.test), written directly
// in the client package's Jest setup (renderWithProviders from pageTestUtils,
// jest-dom matchers): the host module renders the DS page view with the props
// passed straight through — the Meals heading over the tab bar, the New meal
// action and the meal cards with their subtitles on the meals tab, the plans
// list with its heading and New meal plan action under the same chrome on the
// plans tab, the empty states for empty lists, and the loading skeleton with no
// real content while the create action stays rendered.

// The hosts' meals/plans queries, delete mutations, and tab state stay covered
// by web's MealsHubPage test and native's MealsHubScreen test.
describe('MealsHubPage', () => {
  test('renders the heading, the New meal action, and the meal cards', async () => {
    await renderWithProviders(<MealsHubPage {...baseProps} />);
    // The heading and the meals tab both carry the text
    // "Meals" — the chrome renders both.
    expect(screen.getAllByText('Meals').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', {name: 'New meal'}),
    ).toHaveAttribute('href', '/meals/new');
    expect(screen.getByText('Sunday Chicken Dinner')).toBeInTheDocument();
    expect(screen.getByText('2 recipes · 1,240 cal')).toBeInTheDocument();
    expect(screen.getByText('Taco Night')).toBeInTheDocument();
    expect(screen.getByText('3 recipes · 980 cal')).toBeInTheDocument();
    expect(screen.getByText('Pizza Friday')).toBeInTheDocument();
  });

  test('renders the plans list under the hub chrome on the plans tab', async () => {
    await renderWithProviders(<MealsHubPage {...baseProps} activeTab="plans" />);
    expect(screen.getAllByText('Meals').length).toBeGreaterThan(0);
    // The plans tab label and the plans section heading both
    // carry the text "Meal plans".
    expect(screen.getAllByText('Meal plans').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', {name: 'New meal plan'}),
    ).toHaveAttribute('href', '/meal-plans/new');
    expect(screen.getByText('Week of October 19')).toBeInTheDocument();
    expect(
      screen.getByText('7 entries · 2026-10-19 – 2026-10-25'),
    ).toBeInTheDocument();
    expect(screen.getByText('Week of October 26')).toBeInTheDocument();
    expect(
      screen.queryByText('Sunday Chicken Dinner'),
    ).not.toBeInTheDocument();
  });

  test('renders the empty state when the meals list is empty', async () => {
    await renderWithProviders(<MealsHubPage {...baseProps} meals={[]} />);
    expect(screen.getByText('No meals yet.')).toBeInTheDocument();
    expect(
      screen.queryByText('Sunday Chicken Dinner'),
    ).not.toBeInTheDocument();
  });

  test('renders the empty state when the plans list is empty', async () => {
    await renderWithProviders(
      <MealsHubPage {...baseProps} activeTab="plans" plans={[]} />,
    );
    expect(screen.getByText('No meal plans yet.')).toBeInTheDocument();
    expect(
      screen.queryByText('Week of October 19'),
    ).not.toBeInTheDocument();
  });

  test('loading renders the skeleton with no real content and keeps the create action', async () => {
    const view = await renderWithProviders(
      <MealsHubPage {...baseProps} loading />,
    );
    expect(
      screen.queryByText('Sunday Chicken Dinner'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Taco Night')).not.toBeInTheDocument();
    expect(screen.getByText('New meal')).toBeInTheDocument();
    // Positive skeleton assertion, preserving the DS regression
    // test's count (MealsHubPage.test.tsx in the DS repo): exactly
    // 9 hidden bones — 3 dummy rows × (title + subtitle bones +
    // the Delete ghost text bone). Bones are the elements the DS
    // hiddenBones helper counts: name="SkeletonBone" and
    // aria-hidden="true".
    expect(
      view.container.querySelectorAll(
        '[name="SkeletonBone"][aria-hidden="true"]',
      ).length,
    ).toBe(9);
  });
});

// Interaction coverage for the inlined view (fix round on PR #1231): tab
// selection and the row delete actions report through the hub's callbacks,
// on both tabs and in the plans section.
describe('MealsHubPage interactions', () => {
  test('selecting the plans tab and deleting a meal report through the callbacks', async () => {
    const onSelectTab = jest.fn();
    const onDeleteMeal = jest.fn();
    await renderWithProviders(
      <MealsHubPage
        {...baseProps}
        onSelectTab={onSelectTab}
        onDeleteMeal={onDeleteMeal}
      />,
    );
    fireEvent.click(screen.getByRole('tab', {name: 'Meal plans'}));
    expect(onSelectTab).toHaveBeenCalledWith('plans');
    const deleteAction = screen.getAllByText('Delete')[0];
    if (!deleteAction) throw new Error('missing delete action');
    fireEvent.click(deleteAction);
    expect(onDeleteMeal).toHaveBeenCalledWith('sunday-dinner');
  });

  test('deleting a plan on the plans tab reports through onDeletePlan', async () => {
    const onDeletePlan = jest.fn();
    await renderWithProviders(
      <MealsHubPage
        {...baseProps}
        activeTab="plans"
        onDeletePlan={onDeletePlan}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {name: 'Delete Week of October 19'}),
    );
    expect(onDeletePlan).toHaveBeenCalledWith('week-of-oct-19');
  });

  test('the plans tab renders skeleton rows while loading and the empty state for no plans', async () => {
    const loadingRender = await renderWithProviders(
      <MealsHubPage {...baseProps} activeTab="plans" loading />,
    );
    expect(screen.queryByText('Week of October 19')).not.toBeInTheDocument();
    loadingRender.unmount();
    await renderWithProviders(
      <MealsHubPage {...baseProps} activeTab="plans" plans={[]} />,
    );
    expect(screen.getByText('No meal plans yet.')).toBeInTheDocument();
  });
});

describe('MealsHubPage plans without subtitles', () => {
  test('renders a plan row without a subtitle', async () => {
    await renderWithProviders(
      <MealsHubPage
        {...baseProps}
        activeTab="plans"
        plans={[{id: 'bare-plan', href: '/meal-plans/bare-plan', title: 'Bare Plan'}]}
      />,
    );
    expect(screen.getByText('Bare Plan')).toBeInTheDocument();
  });
});
