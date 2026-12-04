import {fireEvent} from '@testing-library/react-native';
import React from 'react';

import {Snackbar} from '@spudly/ui';

import {renderWithProviders} from '../../__tests__/testUtils';

/**
 * The undo snackbar contract (#777, tranche 1) after the
 * rework onto the DS Snackbar (@spudly/ui 16.2.0, DS #969):
 * the detail screen renders the DS Snackbar with the pending
 * undo's message and the Undo / Dismiss controls under their
 * accessible labels, exactly as MealPlanDetailScreen composes
 * it. The DS component is purely presentational — the
 * auto-dismiss timer lives in the pending-undo hook (see
 * useMealPlanInlineEditingTimer.test.tsx).
 */

describe('DS Snackbar (undo composition)', () => {
  test('renders nothing when closed', async () => {
    const {queryByText} = await renderWithProviders(
      <Snackbar
        open={false}
        message="Deleted “Test Recipe”"
        actionLabel="Undo"
        actionAccessibilityLabel="Undo the last meal plan edit"
        onAction={jest.fn()}
        dismissLabel="Dismiss"
        dismissAccessibilityLabel="Dismiss the undo message"
        onDismiss={jest.fn()}
      />,
    );
    expect(queryByText('Undo')).toBeNull();
  });

  test('renders the message and reports Undo and Dismiss presses', async () => {
    const onAction = jest.fn();
    const onDismiss = jest.fn();
    const {findByLabelText, findByText} = await renderWithProviders(
      <Snackbar
        message="Deleted “Test Recipe”"
        actionLabel="Undo"
        actionAccessibilityLabel="Undo the last meal plan edit"
        onAction={onAction}
        dismissLabel="Dismiss"
        dismissAccessibilityLabel="Dismiss the undo message"
        onDismiss={onDismiss}
      />,
    );
    expect(await findByText('Deleted “Test Recipe”')).toBeTruthy();
    fireEvent.press(await findByLabelText('Undo the last meal plan edit'));
    expect(onAction).toHaveBeenCalledTimes(1);
    fireEvent.press(await findByLabelText('Dismiss the undo message'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
