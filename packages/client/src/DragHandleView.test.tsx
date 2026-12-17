import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {DragHandleView} from './DragHandleView.js';

// DragHandleView (#1012, DS #1137 migration): the grip visual copied with
// MealPlanDetailPage — it renders as a labelled image, defaulting its
// accessible name to the reorder gesture and honouring a host-supplied one.
describe('DragHandleView', () => {
  test('renders with the default accessibility label', async () => {
    await renderWithProviders(<DragHandleView />);
    expect(screen.getByLabelText('Drag to reorder')).toBeInTheDocument();
  });

  test('renders with a host-supplied accessibility label', async () => {
    await renderWithProviders(
      <DragHandleView accessibilityLabel="Reorder Sunday Dinner" />,
    );
    expect(
      screen.getByLabelText('Reorder Sunday Dinner'),
    ).toBeInTheDocument();
  });
});
