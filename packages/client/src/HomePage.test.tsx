import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './editRecipeFixtures.js';
import {homeFixture} from './homeFixtures.js';
import {HomePage, type HomePageProps} from './HomePage.js';

const baseProps: HomePageProps = {
  ...homeFixture,
  title: 'Welcome to Eciperay',
  browseHref: '/recipes',
  addHref: '/recipes/new',
  sharedWithMeHref: '/shared-with-me',
  onLogCookPress: () => { /* noop */ },
};

// Dedicated tests for the migrated HomePage host module
// (#1001, DS #1137; per DS #1103 the page has its own test
// file): the host module renders the DS page view with the
// props passed straight through — the heading, subtitle, and
// navigation actions, the recently-viewed rows with their
// log-cook star labels, the empty message for an empty list,
// and the footer when the host supplies one. The host's data
// fetching and cook-log mutation stay covered by native's
// HomeScreen test.
describe('HomePage', () => {
  test('renders the heading, actions, and recently-viewed rows', async () => {
    await renderWithProviders(<HomePage {...baseProps} />);
    expect(screen.getByText('Welcome to Eciperay')).toBeInTheDocument();
    expect(
      screen.getByText('Your recipes, organized and ready to cook.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: 'Browse recipes'}),
    ).toHaveAttribute('href', '/recipes');
    expect(screen.getByRole('link', {name: 'Add a recipe'})).toHaveAttribute(
      'href',
      '/recipes/new',
    );
    expect(
      screen.getByRole('link', {name: 'Shared with me'}),
    ).toHaveAttribute('href', '/shared-with-me');
    expect(screen.getByText('Recently viewed')).toBeInTheDocument();
    expect(screen.getByText('Tuscan Chicken')).toBeInTheDocument();
    expect(screen.getByText('4 servings · 45 min')).toBeInTheDocument();
    expect(screen.getByText('Fudgy Brownies')).toBeInTheDocument();
    expect(
      screen.getByLabelText(
        'Log a cook of Tuscan Chicken, rated 4 out of 5 stars',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Log a cook of Fudgy Brownies'),
    ).toBeInTheDocument();
  });

  test('renders the empty message when there are no recipes', async () => {
    await renderWithProviders(<HomePage {...baseProps} recipes={[]} />);
    expect(
      screen.getByText(
        'No recipes yet. Add your first recipe to get started.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Tuscan Chicken')).not.toBeInTheDocument();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <HomePage {...baseProps} footer={eciperayFooterFixture} />,
    );
    expect(screen.getByText('Welcome to Eciperay')).toBeInTheDocument();
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('the lead image renders with and without an accessibility label', async () => {
    const leaded = await renderWithProviders(
      <HomePage
        {...baseProps}
        leadImageUrl="https://example.com/lead.jpg"
        leadImageAccessibilityLabel="A table of recipes"
      />,
    );
    expect(screen.getByLabelText('A table of recipes')).toBeInTheDocument();
    leaded.unmount();
    await renderWithProviders(
      <HomePage {...baseProps} leadImageUrl="https://example.com/lead2.jpg" />,
    );
    expect(screen.getByText('Welcome to Eciperay')).toBeInTheDocument();
  });

  test('renders the loading skeleton rows while loading', async () => {
    await renderWithProviders(<HomePage {...baseProps} loading />);
    expect(screen.getByText('Welcome to Eciperay')).toBeInTheDocument();
    expect(screen.queryByText('Tuscan Chicken')).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        'No recipes yet. Add your first recipe to get started.',
      ),
    ).not.toBeInTheDocument();
  });

  test('renders the cook-log form under the open row only', async () => {
    await renderWithProviders(
      <HomePage
        {...baseProps}
        cookLogForm={{
          recipeId: 'tuscan-chicken',
          onSubmit: () => { /* noop */ },
          onSkip: () => { /* noop */ },
          isPending: false,
        }}
      />,
    );
    expect(screen.getByText('How did it go?')).toBeInTheDocument();
    expect(
      screen.queryByLabelText(
        'Log a cook of Tuscan Chicken, rated 4 out of 5 stars',
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText('Log a cook of Fudgy Brownies'),
    ).toBeInTheDocument();
  });
});
