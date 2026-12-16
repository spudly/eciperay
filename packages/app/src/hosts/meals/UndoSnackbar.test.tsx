import {fireEvent} from '@testing-library/react-native';
import React from 'react';

import {MealPlanDetailPage} from '@eciperay/client';

import {renderWithProviders} from '../../__tests__/testUtils';

/**
 * The undo snackbar contract (#777, tranche 1) after the
 * rework onto @spudly/ui 16.3.0 (DS #1016): the Snackbar is
 * an internal DS widget, not a root export — the host passes
 * the pending undo as the MealPlanDetailPage's `undoNotice`
 * prop and the page renders the snackbar itself, reporting
 * the Undo / Dismiss presses through `onUndo` / `onDismiss`.
 * The page component is purely presentational — the
 * auto-dismiss timer lives in the pending-undo hook (see
 * useMealPlanInlineEditingTimer.test.tsx).
 */

const notice = {
  message: 'Deleted “Test Recipe”',
  actionLabel: 'Undo',
  actionAccessibilityLabel: 'Undo the last meal plan edit',
  dismissLabel: 'Dismiss',
  dismissAccessibilityLabel: 'Dismiss the undo message',
};

describe('MealPlanDetailPage undo notice (undo composition)', () => {
  test('renders no snackbar without a notice', async () => {
    const {queryByText} = await renderWithProviders(
      <MealPlanDetailPage
        state="ready"
        title="Test Plan"
        shoppingListHref="/meal-plans/test/shopping-list"
        editHref="/meal-plans/test/edit"
        entries={[]}
        undoNotice={null}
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
      <MealPlanDetailPage
        state="ready"
        title="Test Plan"
        shoppingListHref="/meal-plans/test/shopping-list"
        editHref="/meal-plans/test/edit"
        entries={[]}
        undoNotice={notice}
        onUndo={onUndo}
        onDismiss={onDismiss}
      />,
    );
    expect(await findByText('Deleted “Test Recipe”')).toBeTruthy();
    fireEvent.press(await findByLabelText('Undo the last meal plan edit'));
    expect(onUndo).toHaveBeenCalledTimes(1);
    fireEvent.press(await findByLabelText('Dismiss the undo message'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
