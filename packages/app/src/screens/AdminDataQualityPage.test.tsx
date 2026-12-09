import React from 'react';

import {renderWithProviders} from '../__tests__/testUtils';

import {adminDataQualityRowsFixture} from './adminDataQualityFixtures';
import {AdminDataQualityPage} from './AdminDataQualityPage';

const noopHandlers = {
  onGenerateImage: () => undefined,
  onRunLinking: () => undefined,
  onSetProvenance: () => undefined,
  onReword: () => undefined,
  onMakePublic: () => undefined,
};

// Adapted from the DS page's contract (#993 migration, DS
// AdminDataQualityPage.test.ts): the migrated host copy renders
// the page title, groups its rows under their issue-kind
// headings, offers the mechanical fix for the issue a row
// actually has, and renders the empty state for an empty queue.
describe('AdminDataQualityPage (#993)', () => {
  test('renders its title and a row under its issue heading', async () => {
    const {getByText, getAllByText} = await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
      />,
    );
    expect(getByText('Data quality')).toBeTruthy();
    expect(getAllByText('Weeknight Tomato Pasta').length).toBeGreaterThan(0);
    expect(getAllByText('cook@example.com').length).toBeGreaterThan(0);
  });

  test('offers generate image only on a no-image row', async () => {
    const {getAllByRole, queryByRole} = await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
      />,
    );
    expect(
      getAllByRole('button', {
        name: 'Generate image for Weeknight Tomato Pasta',
      }).length,
    ).toBeGreaterThan(0);
    expect(
      queryByRole('button', {
        name: "Generate image for Grandma's Cookbook Cake",
      }),
    ).toBeNull();
  });

  test('renders the empty state for an empty queue', async () => {
    const {getByText} = await renderWithProviders(
      <AdminDataQualityPage rows={[]} {...noopHandlers} />,
    );
    expect(getByText('No recipes need attention.')).toBeTruthy();
  });
});
