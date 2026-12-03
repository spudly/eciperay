import {waitFor} from '@testing-library/react-native';
import React from 'react';

import {renderWithProviders} from '../../__tests__/testUtils';

import {
  MealPlanUndoSnackbar,
  UNDO_SNACKBAR_AUTO_DISMISS_MS,
} from './MealPlanUndoSnackbar';

/**
 * The MealPlanUndoSnackbar auto-dismiss contract (#777,
 * tranche 1), in its own file: fake timers and timer spies
 * both fight this harness's async render helper, so the test
 * uses the real clock — the panel dismisses itself once the
 * snackbar window (UNDO_SNACKBAR_AUTO_DISMISS_MS, 8s; the
 * suite's test timeout is 15s) has elapsed, and not before
 * roughly half of it.
 */

describe('MealPlanUndoSnackbar auto-dismiss', () => {
  test('auto-dismisses after the snackbar window', async () => {
    const onDismiss = jest.fn();
    const {findByText} = await renderWithProviders(
      <MealPlanUndoSnackbar
        undo={{entries: [], message: 'Deleted “Test Recipe”'}}
        onUndo={jest.fn()}
        onDismiss={onDismiss}
      />,
    );
    expect(await findByText('Deleted “Test Recipe”')).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
    await waitFor(
      () => {
        expect(onDismiss).toHaveBeenCalledTimes(1);
      },
      {timeout: UNDO_SNACKBAR_AUTO_DISMISS_MS + 4000, interval: 250},
    );
  });
});
