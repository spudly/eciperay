import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {mealPlanDetailFixture} from './mealPlanDetailFixtures.js';
import {
  MealPlanDetailPage,
  type MealPlanDetailPageProps,
} from './MealPlanDetailPage.js';

const fixture = mealPlanDetailFixture;

const noop = () => {
  /* noop */
};

const baseProps: MealPlanDetailPageProps = {
  ...fixture.weekProps,
  entries: fixture.entries,
};

// Dedicated tests for the migrated MealPlanDetailPage host
// module (#1012, DS #1137; per DS #1103 the page has its own
// test file), written directly in the client package's Jest
// setup (renderWithProviders from pageTestUtils, jest-dom
// matchers): the host module renders the DS page view with
// the props passed straight through — the plan title, notes,
// date range, and nutrition line, the goals section's rows,
// the Shopping list / Edit href links, entry rows in host
// order with the unavailable entry suffixed and non-link, the
// weekly-totals band only when the prop is supplied, the bare
// Entries section for an entry-less plan, the undo notice,
// and the loading skeleton with no real plan content. The
// hosts' plan queries, inline editing, and drag bindings stay
// covered by web's MealPlanDetailPage tests and native's
// MealPlanDetailView / MealPlanDetailScreen tests.
describe('MealPlanDetailPage', () => {
  test('renders title, notes, date range, and nutrition, then the goals rows', async () => {
    await renderWithProviders(<MealPlanDetailPage {...baseProps} />);
    expect(screen.getByText('This week')).toBeInTheDocument();
    expect(
      screen.getByText('Family dinners — keep weeknights simple.'),
    ).toBeInTheDocument();
    expect(screen.getByText('2026-10-19 – 2026-10-25')).toBeInTheDocument();
    expect(
      screen.getByText('Plan total: 2,140 cal · Protein 118 g'),
    ).toBeInTheDocument();
    expect(screen.getByText('1850 / 2000 · On track')).toBeInTheDocument();
    expect(screen.getByText('118 / 120 · On track')).toBeInTheDocument();
    expect(screen.getByText('62 / 60 · Above goal')).toBeInTheDocument();
  });

  test('renders the Shopping list and Edit links with their hrefs', async () => {
    await renderWithProviders(<MealPlanDetailPage {...baseProps} />);
    expect(screen.getByRole('link', {name: 'Shopping list'})).toHaveAttribute(
      'href',
      '/meal-plans/this-week/shopping-list',
    );
    expect(screen.getByRole('link', {name: 'Edit'})).toHaveAttribute(
      'href',
      '/meal-plans/this-week/edit',
    );
  });

  test('renders entry rows as links; the unavailable entry is suffixed and not a link', async () => {
    await renderWithProviders(<MealPlanDetailPage {...baseProps} />);
    expect(screen.getByRole('link', {name: /Sunday Dinner/})).toHaveAttribute(
      'href',
      '/meals/meal-sunday-dinner',
    );
    expect(screen.getByRole('link', {name: /Test Recipe/})).toHaveAttribute(
      'href',
      '/recipes/recipe-test',
    );
    expect(
      screen.getByText('Shared Pasta Bake (unavailable)'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', {name: /Shared Pasta Bake/}),
    ).not.toBeInTheDocument();
  });

  test('renders the weekly-totals band only when the prop is supplied', async () => {
    const bare = await renderWithProviders(
      <MealPlanDetailPage {...baseProps} />,
    );
    expect(screen.queryByText('Weekly totals')).not.toBeInTheDocument();
    expect(screen.queryByText('12,950 cal')).not.toBeInTheDocument();
    bare.unmount();
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        weeklyTotals={fixture.weeklyTotals}
      />,
    );
    expect(screen.getByText('Weekly totals')).toBeInTheDocument();
    expect(screen.getByText('12,950 cal')).toBeInTheDocument();
    expect(screen.getByText('1,850 cal / day')).toBeInTheDocument();
  });

  test('renders the bare Entries section for an entry-less plan', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        entries={[]}
      />,
    );
    expect(screen.getByText('Entries')).toBeInTheDocument();
    expect(screen.queryByText('Sunday Dinner')).not.toBeInTheDocument();
  });

  test('renders the undo notice message when the host passes one', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        undoNotice={{
          message: 'Deleted “Sunday Dinner”',
          actionLabel: 'Undo',
          actionAccessibilityLabel: 'Undo the last meal plan edit',
          dismissLabel: 'Dismiss',
          dismissAccessibilityLabel: 'Dismiss the undo message',
        }}
        onUndo={noop}
        onDismiss={noop}
      />,
    );
    expect(screen.getByText('Deleted “Sunday Dinner”')).toBeInTheDocument();
  });

  test('loading renders the skeleton with no real plan content', async () => {
    await renderWithProviders(<MealPlanDetailPage state="loading" />);
    expect(screen.queryByText('This week')).not.toBeInTheDocument();
    expect(screen.queryByText('Sunday Dinner')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Family dinners — keep weeknights simple.'),
    ).not.toBeInTheDocument();
  });
});
