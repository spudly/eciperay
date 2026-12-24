import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {LogEntryCard} from './LogEntryCard.js';

// LogEntryCard (#1016): the cook-log entry card copied with RecipeDetailPage —
// dated header with optional rating, optional notes, optional delete action,
// and a skeleton branch under loading.
describe('LogEntryCard', () => {
  test('renders date, rating, and notes', async () => {
    await renderWithProviders(
      <LogEntryCard dateLabel="Dec 20, 2026" starRating={4} notes="Kids asked for seconds." />,
    );
    expect(screen.getByText('Dec 20, 2026')).toBeInTheDocument();
    expect(screen.getByLabelText('4 stars')).toBeInTheDocument();
    expect(screen.getByText('Kids asked for seconds.')).toBeInTheDocument();
  });

  test('renders a bare card with no rating, notes, or delete', async () => {
    await renderWithProviders(<LogEntryCard dateLabel="Dec 21, 2026" />);
    expect(screen.getByText('Dec 21, 2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Delete'})).toBeNull();
  });

  test('fires the delete callback with its entry-specific label', async () => {
    const onDeletePress = jest.fn();
    await renderWithProviders(
      <LogEntryCard
        dateLabel="Dec 20, 2026"
        onDeletePress={onDeletePress}
        deleteAccessibilityLabel="Delete entry Dec 20, 2026"
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Delete entry Dec 20, 2026'}));
    expect(onDeletePress).toHaveBeenCalledTimes(1);
  });

  test('renders the delete button without a custom label', async () => {
    const onDeletePress = jest.fn();
    await renderWithProviders(
      <LogEntryCard dateLabel="Dec 20, 2026" onDeletePress={onDeletePress} />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
    expect(onDeletePress).toHaveBeenCalledTimes(1);
  });

  test('renders the loading skeleton with rating, notes, and delete slots', async () => {
    const onDeletePress = jest.fn();
    await renderWithProviders(
      <LogEntryCard
        dateLabel="Dec 20, 2026"
        starRating={5}
        notes="Cook log notes"
        loading
        onDeletePress={onDeletePress}
        deleteAccessibilityLabel="Delete entry Dec 20, 2026"
      />,
    );
    expect(screen.queryByText('Dec 20, 2026')).toBeNull();
  });

  test('renders the loading skeleton without optional slots', async () => {
    await renderWithProviders(<LogEntryCard dateLabel="Dec 20, 2026" loading />);
    expect(screen.queryByText('Dec 20, 2026')).toBeNull();
  });
});
