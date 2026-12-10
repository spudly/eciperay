import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {adminDataQualityRowsFixture} from './adminDataQualityFixtures.js';
import {AdminDataQualityPage} from './AdminDataQualityPage.js';

const noopHandlers = {
  onGenerateImage: () => {
    /* noop */
  },
  onRunLinking: () => {
    /* noop */
  },
  onSetProvenance: () => {
    /* noop */
  },
  onReword: () => {
    /* noop */
  },
  onMakePublic: () => {
    /* noop */
  },
};

// Adapted from the DS page's contract (#993 migration, DS
// AdminDataQualityPage.test.ts): the migrated host copy renders
// the page title, groups its rows under their issue-kind
// headings, offers the mechanical fix for the issue a row
// actually has, and renders the empty state for an empty queue.
describe('AdminDataQualityPage (#993)', () => {
  test('renders its title and a row under its issue heading', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
      />,
    );
    expect(screen.getByText('Data quality')).toBeTruthy();
    expect(
      screen.getAllByText('Weeknight Tomato Pasta').length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('cook@example.com').length).toBeGreaterThan(0);
  });

  test('offers generate image only on a no-image row', async () => {
    await renderWithProviders(
      <AdminDataQualityPage
        rows={adminDataQualityRowsFixture}
        {...noopHandlers}
      />,
    );
    expect(
      screen.getAllByRole('button', {
        name: 'Generate image for Weeknight Tomato Pasta',
      }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', {
        name: "Generate image for Grandma's Cookbook Cake",
      }),
    ).toBeNull();
  });

  test('renders the empty state for an empty queue', async () => {
    await renderWithProviders(
      <AdminDataQualityPage rows={[]} {...noopHandlers} />,
    );
    expect(screen.getByText('No recipes need attention.')).toBeTruthy();
  });
});
