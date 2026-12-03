import {fireEvent} from '@testing-library/react-native';
import React from 'react';

import {renderWithProviders} from '../../__tests__/testUtils';

import {MealPlanMovePicker} from './MealPlanMovePicker';

/**
 * The MealPlanMovePicker contract (#646, tranche 4; coverage #787
 * tranche A): the two-step "Move to day…" flow — pick an entry,
 * then pick a day — plus its empty states and the current-day
 * treatment. The picker is pure props, so these tests pin the
 * rendered rows, the labels, and the callback wiring directly.
 */

const ENTRIES = [
  {clientKey: 'meal:meal-1@2026-10-19', title: 'Sunday Dinner', day: '2026-10-19'},
  {clientKey: 'recipe:recipe-1@', title: 'Test Recipe', day: null},
];
const DAYS = ['2026-10-19', '2026-10-20'];

describe('MealPlanMovePicker', () => {
  test('lists entries with their day suffix and moves the selected entry', async () => {
    const onMove = jest.fn();
    const onClose = jest.fn();
    const {findByLabelText, findByText} = await renderWithProviders(
      <MealPlanMovePicker
        entries={ENTRIES}
        days={DAYS}
        onMove={onMove}
        onClose={onClose}
      />,
    );
    // Step one: the generic title and one row per entry; the dated
    // entry carries its day suffix, the undated one does not.
    expect(await findByText('Move to day…')).toBeTruthy();
    expect(await findByText('Sunday Dinner · 2026-10-19')).toBeTruthy();
    expect(await findByText('Test Recipe')).toBeTruthy();

    fireEvent.press(
      await findByLabelText('Move Sunday Dinner to another day'),
    );

    // Step two: the title names the entry, days are listed, and the
    // entry's current day is marked.
    expect(await findByText('Move “Sunday Dinner” to…')).toBeTruthy();
    expect(await findByText('2026-10-19 (current day)')).toBeTruthy();
    expect(await findByText('2026-10-20')).toBeTruthy();

    fireEvent.press(
      await findByLabelText('Move Sunday Dinner to 2026-10-20'),
    );
    expect(onMove).toHaveBeenCalledWith(
      'meal:meal-1@2026-10-19',
      '2026-10-20',
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  test('marks the current day row disabled', async () => {
    const {findByLabelText} = await renderWithProviders(
      <MealPlanMovePicker
        entries={ENTRIES}
        days={DAYS}
        onMove={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    fireEvent.press(
      await findByLabelText('Move Sunday Dinner to another day'),
    );
    const currentDay = await findByLabelText(
      'Move Sunday Dinner to 2026-10-19',
    );
    expect(currentDay.props.accessibilityState?.disabled).toBe(true);
    const otherDay = await findByLabelText(
      'Move Sunday Dinner to 2026-10-20',
    );
    expect(otherDay.props.accessibilityState?.disabled).toBeFalsy();
  });

  test('shows the no-entries message and cancels', async () => {
    const onClose = jest.fn();
    const {findByLabelText, findByText} = await renderWithProviders(
      <MealPlanMovePicker
        entries={[]}
        days={DAYS}
        onMove={jest.fn()}
        onClose={onClose}
      />,
    );
    expect(await findByText('No entries to move.')).toBeTruthy();
    fireEvent.press(await findByLabelText('Cancel moving'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('shows the no-days message once an entry is selected with no days', async () => {
    const {findByLabelText, findByText} = await renderWithProviders(
      <MealPlanMovePicker
        entries={ENTRIES}
        days={[]}
        onMove={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    fireEvent.press(await findByLabelText('Move Test Recipe to another day'));
    expect(await findByText('Move “Test Recipe” to…')).toBeTruthy();
    expect(await findByText('No other days in this plan.')).toBeTruthy();
  });

  test('cancels from the day step without moving', async () => {
    const onMove = jest.fn();
    const onClose = jest.fn();
    const {findByLabelText} = await renderWithProviders(
      <MealPlanMovePicker
        entries={ENTRIES}
        days={DAYS}
        onMove={onMove}
        onClose={onClose}
      />,
    );
    fireEvent.press(
      await findByLabelText('Move Sunday Dinner to another day'),
    );
    fireEvent.press(await findByLabelText('Cancel moving'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onMove).not.toHaveBeenCalled();
  });
});
