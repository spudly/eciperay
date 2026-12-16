import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  recipesPageDiscoveryItems,
  recipesPageGroupedSections,
  recipesPageOwnItems,
} from './recipesPageFixtures.js';
import {RecipesPage, type RecipesPageProps} from './RecipesPage.js';

const noop = () => {
  /* noop */
};

const baseProps: RecipesPageProps = {
  ownTitle: 'Your recipes',
  ownRecipes: recipesPageOwnItems,
  discoveryTitle: 'Discover',
  discoveryRecipes: recipesPageDiscoveryItems,
  onLogCookPress: noop,
  search: '',
  onSearchChange: noop,
};

// Dedicated tests for the migrated RecipesPage host module
// (#1018, DS #1137): the host module renders the DS page view
// with props passed straight through — pinning the DS coverage
// (its manual test steps and the DS contract test's rendered
// states) through the delegation: the own section before the
// discovery section, the shared-with-me badge, the log-cook
// control names and their suppression, section independence,
// the empty-state defaults, the host-optional discovery
// section, no search or filter UI on the page, the page-title
// heading, grouped own sections, and the public variant. Host
// queries, filtering, and mutations stay covered by the hosts'
// own screen tests (web's RecipesPage, native's RecipesScreen).
describe('RecipesPage', () => {
  test('renders the own section before the discovery section, rows linking by href', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} />);
    const ownHeading = screen.getByText('Your recipes');
    const discoveryHeading = screen.getByText('Discover');
    expect(
      ownHeading.compareDocumentPosition(discoveryHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: /Creamy Tuscan Garlic Chicken/}),
    ).toHaveAttribute('href', '/recipes/tuscan-chicken');
  });

  test('shared items carry their caller-supplied badge; created rows carry none', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} />);
    expect(screen.getAllByText('Shared with you')).toHaveLength(2);
    expect(screen.getByText('Arroz con Pollo')).toBeInTheDocument();
  });

  test('the log-cook control names carry the rating; canLogCook false suppresses the control', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} />);
    expect(
      screen.getByLabelText(
        'Log a cook of Creamy Tuscan Garlic Chicken, rated 4.5 out of 5 stars',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Log a cook of Beef Chili'),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Log a cook of Arroz con Pollo/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Log a cook of Fudgy Brownies/),
    ).not.toBeInTheDocument();
  });

  test('the cook-log form renders under its row and hides that row log-cook control', async () => {
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        cookLogForm={{
          recipeId: 'tuscan-chicken',
          onSubmit: noop,
          onSkip: noop,
          isPending: false,
        }}
      />,
    );
    expect(
      screen.queryByLabelText(
        'Log a cook of Creamy Tuscan Garlic Chicken, rated 4.5 out of 5 stars',
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText('Log a cook of Beef Chili'),
    ).toBeInTheDocument();
  });

  test('section states are independent: a discovery error leaves the own rows untouched', async () => {
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        discoveryRecipes={[]}
        discoveryErrorMessage="We couldn't load public recipes. Check your connection and try again."
      />,
    );
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
    expect(
      screen.getByText(
        "We couldn't load public recipes. Check your connection and try again.",
      ),
    ).toBeInTheDocument();
  });

  test('the empty states carry the defaults when both sections are empty', async () => {
    await renderWithProviders(
      <RecipesPage {...baseProps} ownRecipes={[]} discoveryRecipes={[]} />,
    );
    expect(screen.getByText('No recipes found.')).toBeInTheDocument();
    expect(
      screen.getByText('No public recipes match your search.'),
    ).toBeInTheDocument();
  });

  test('the discovery section is host-optional: omitted props produce no discovery section', async () => {
    await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownRecipes={recipesPageOwnItems}
        onLogCookPress={noop}
        search=""
        onSearchChange={noop}
      />,
    );
    expect(screen.getByText('Creamy Tuscan Garlic Chicken')).toBeInTheDocument();
    expect(screen.queryByText('Discover')).not.toBeInTheDocument();
  });

  test('no search field or filter UI renders on the page', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} />);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByText('Filters')).not.toBeInTheDocument();
  });

  test('the caller-supplied page title renders as the page heading', async () => {
    await renderWithProviders(<RecipesPage {...baseProps} title="Recipes" />);
    expect(
      screen.getByRole('heading', {name: 'Recipes'}),
    ).toBeInTheDocument();
  });

  test('grouped own sections render one heading per group with its rows, in caller order', async () => {
    await renderWithProviders(
      <RecipesPage
        ownTitle="Your recipes"
        ownSections={recipesPageGroupedSections}
        onLogCookPress={noop}
        search=""
        onSearchChange={noop}
      />,
    );
    const mains = screen.getByText('Mains');
    const desserts = screen.getByText('Desserts');
    const slowCooker = screen.getByText('Slow cooker');
    expect(
      mains.compareDocumentPosition(desserts) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      desserts.compareDocumentPosition(slowCooker) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('Beef Chili')).toBeInTheDocument();
  });

  test('public variant renders the catalog through the page with its title heading', async () => {
    await renderWithProviders(
      <RecipesPage
        variant="public"
        title="Public recipes"
        recipes={recipesPageDiscoveryItems}
        search=""
        onSearchChange={noop}
      />,
    );
    expect(
      screen.getByRole('heading', {name: 'Public recipes'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', {name: /Creamy Tuscan Garlic Chicken/}),
    ).toHaveAttribute(
      'href',
      '/recipe/tuscan-chicken/creamy-tuscan-garlic-chicken',
    );
  });

  test('loading renders no real content in either section', async () => {
    await renderWithProviders(
      <RecipesPage
        {...baseProps}
        ownRecipes={[]}
        discoveryRecipes={[]}
        loadingOwn
        loadingDiscovery
      />,
    );
    expect(
      screen.queryByText('Creamy Tuscan Garlic Chicken'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('No recipes found.')).not.toBeInTheDocument();
  });
});
