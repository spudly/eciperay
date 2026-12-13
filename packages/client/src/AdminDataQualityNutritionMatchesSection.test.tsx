import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {adminDataQualityNutritionMatchesFixture} from './adminDataQualityFixtures.js';
import {AdminDataQualityNutritionMatchesSection} from './AdminDataQualityNutritionMatchesSection.js';

describe('AdminDataQualityNutritionMatchesSection', () => {
  test('renders matches with their candidates and the OFF attribution (#1051)', async () => {
    await renderWithProviders(
      <AdminDataQualityNutritionMatchesSection
        matches={adminDataQualityNutritionMatchesFixture}
        confirmingId={null}
        rejectingId={null}
        onConfirm={jest.fn()}
        onReject={jest.fn()}
      />,
    );
    expect(screen.getByText('Nutrition matches to confirm')).toBeTruthy();
    expect(screen.getByText('hazelnut spread')).toBeTruthy();
    expect(screen.getByText('Hazelnut spread, ready-to-eat')).toBeTruthy();
    // The OFF candidate carries its ODbL attribution in the section.
    expect(screen.getByText(/Open Food Facts contributors/)).toBeTruthy();
  });

  test('confirms a candidate and keeps an estimate (#1051)', async () => {
    const onConfirm = jest.fn();
    const onReject = jest.fn();
    await renderWithProviders(
      <AdminDataQualityNutritionMatchesSection
        matches={adminDataQualityNutritionMatchesFixture}
        confirmingId={null}
        rejectingId={null}
        onConfirm={onConfirm}
        onReject={onReject}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm match Hazelnut spread, ready-to-eat for hazelnut spread',
      }),
    );
    expect(onConfirm).toHaveBeenCalledWith('nutrition-1', 'candidate-1');
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Keep AI estimate for hazelnut spread',
      }),
    );
    expect(onReject).toHaveBeenCalledWith('nutrition-1');
  });
});
