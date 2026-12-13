import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {mealDetailFixture} from './mealDetailFixtures.js';
import {
  MealDetailPage,
  type MealDetailPageProps,
} from './MealDetailPage.js';

const fixture = mealDetailFixture;

const baseProps: MealDetailPageProps = {
  title: fixture.title,
  notes: fixture.notes,
  nutritionLabel: fixture.nutritionLabel,
  members: fixture.members,
  cookHref: '/meals/sunday-chicken-dinner/cook',
  editHref: '/meals/sunday-chicken-dinner/edit',
};

// Dedicated tests for the migrated MealDetailPage host module
// (#1010, DS #1137; per DS #1103 the page has its own test
// file), written directly in the client package's Jest setup
// (renderWithProviders from pageTestUtils, jest-dom matchers):
// the host module renders the DS page view with the props
// passed straight through — the title, notes, and nutrition
// line, the Cook/Edit href links, member rows in host order
// with the unavailable member disabled and suffixed, the
// direct-ingredients section only for a non-empty list, and
// the loading skeleton with no real meal content. The hosts'
// data fetching stays covered by web's MealDetailPage test and
// native's MealDetailScreen test.
describe('MealDetailPage', () => {
  test('renders title, notes, and nutrition, then the Cook/Edit links', async () => {
    await renderWithProviders(<MealDetailPage {...baseProps} />);
    expect(screen.getByText('Sunday Chicken Dinner')).toBeInTheDocument();
    expect(
      screen.getByText('The kids asked for the Tuscan chicken again.'),
    ).toBeInTheDocument();
    expect(screen.getByText('1,240 cal · 82g protein')).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Cook meal'})).toHaveAttribute(
      'href',
      '/meals/sunday-chicken-dinner/cook',
    );
    expect(screen.getByRole('link', {name: 'Edit'})).toHaveAttribute(
      'href',
      '/meals/sunday-chicken-dinner/edit',
    );
  });

  test('omits the notes and nutrition lines when they are absent', async () => {
    await renderWithProviders(
      <MealDetailPage
        title={fixture.title}
        members={fixture.members.slice(0, 1)}
        cookHref={baseProps.cookHref}
        editHref={baseProps.editHref}
      />,
    );
    expect(screen.getByText('Sunday Chicken Dinner')).toBeInTheDocument();
    expect(
      screen.queryByText('The kids asked for the Tuscan chicken again.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('1,240 cal · 82g protein')).not.toBeInTheDocument();
  });

  test('renders member rows as links; the unavailable member is suffixed and not a link', async () => {
    await renderWithProviders(<MealDetailPage {...baseProps} />);
    expect(
      screen.getByRole('link', {name: /Creamy Tuscan Garlic Chicken/}),
    ).toHaveAttribute('href', '/recipes/tuscan-chicken');
    expect(
      screen.getByRole('link', {name: /Fudgy Brownies/}),
    ).toHaveAttribute('href', '/recipes/fudgy-brownies');
    expect(screen.getByText('Arroz con Pollo (unavailable)')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', {name: /Arroz con Pollo/}),
    ).not.toBeInTheDocument();
  });

  test('renders the direct-ingredients section only for a non-empty list, as plain rows', async () => {
    await renderWithProviders(
      <MealDetailPage {...baseProps} ingredients={fixture.ingredients} />,
    );
    expect(screen.getByText('Ingredients')).toBeInTheDocument();
    expect(screen.getByText('Olive oil')).toBeInTheDocument();
    expect(screen.getByText('Parmesan')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', {name: /Olive oil/}),
    ).not.toBeInTheDocument();
  });

  test('omits the direct-ingredients section when no ingredients are passed', async () => {
    await renderWithProviders(<MealDetailPage {...baseProps} />);
    expect(screen.queryByText('Ingredients')).not.toBeInTheDocument();
    expect(screen.queryByText('Olive oil')).not.toBeInTheDocument();
  });

  test('loading renders the skeleton with no real meal content', async () => {
    await renderWithProviders(<MealDetailPage {...baseProps} loading />);
    expect(
      screen.queryByText('Creamy Tuscan Garlic Chicken'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('The kids asked for the Tuscan chicken again.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('1,240 cal · 82g protein')).not.toBeInTheDocument();
    expect(screen.queryByText('Ingredients')).not.toBeInTheDocument();
  });
});
