import {fireEvent, screen} from '@testing-library/react';

import {ShoppingListPage} from './ShoppingListPage.js';
import {eciperayFooterFixture} from './tagsFixtures.js';
import {renderWithProviders} from './test/pageTestUtils.js';
import {shoppingListFixture} from './tranche2PageFixtures.js';

const noop = () => {
  /* noop */
};

// Dedicated tests for the migrated ShoppingListPage host module (#1020,
// DS #1137): lines render with their quantity/optional detail, toggles
// report the line key, loading renders skeleton rows under the title,
// and an empty list renders the empty state.
describe('ShoppingListPage', () => {
  test('renders lines and reports toggles', async () => {
    const onToggleLine = jest.fn();
    await renderWithProviders(
      <ShoppingListPage
        footer={eciperayFooterFixture}
        lines={shoppingListFixture.lines}
        onToggleLine={onToggleLine}
      />,
    );
    expect(screen.getByText('Shopping list')).toBeInTheDocument();
    expect(screen.getByText('Chicken breast')).toBeInTheDocument();
    expect(screen.getByText(/Parmesan, grated/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Heavy cream'));
    expect(onToggleLine).toHaveBeenCalledWith('heavy-cream');
  });

  test('renders skeleton rows while loading', async () => {
    await renderWithProviders(
      <ShoppingListPage lines={[]} loading onToggleLine={noop} />,
    );
    expect(screen.getByText('Shopping list')).toBeInTheDocument();
    expect(screen.queryByText('No items on this list.')).toBeNull();
  });

  test('renders the empty state for an empty list', async () => {
    await renderWithProviders(
      <ShoppingListPage lines={[]} onToggleLine={noop} />,
    );
    expect(screen.getByText('No items on this list.')).toBeInTheDocument();
  });
});
