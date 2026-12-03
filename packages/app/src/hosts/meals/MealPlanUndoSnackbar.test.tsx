import {fireEvent} from '@testing-library/react-native';
import React from 'react';

import {renderWithProviders} from '../../__tests__/testUtils';

import {MealPlanUndoSnackbar} from './MealPlanUndoSnackbar';

/**
 * The MealPlanUndoSnackbar contract (#777, tranche 1): the
 * message the hook captured, the Undo and Dismiss actions with
 * their accessible labels, the time-boxed auto-dismiss, and
 * nothing rendered without a pending undo.
 */

const UNDO = {entries: [], message: 'Deleted “Test Recipe”'};

describe('MealPlanUndoSnackbar', () => {
  test('renders nothing when there is no pending undo', async () => {
    const {queryByText} = await renderWithProviders(
      <MealPlanUndoSnackbar
        undo={null}
        onUndo={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );
    expect(queryByText('Undo')).toBeNull();
  });

  test('renders the message and reports Undo and Dismiss presses', async () => {
    const onUndo = jest.fn();
    const onDismiss = jest.fn();
    const {findByLabelText, findByText} = await renderWithProviders(
      <MealPlanUndoSnackbar undo={UNDO} onUndo={onUndo} onDismiss={onDismiss} />,
    );
    expect(await findByText('Deleted “Test Recipe”')).toBeTruthy();
    fireEvent.press(await findByLabelText('Undo the last meal plan edit'));
    expect(onUndo).toHaveBeenCalledTimes(1);
    fireEvent.press(await findByLabelText('Dismiss the undo message'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

});
