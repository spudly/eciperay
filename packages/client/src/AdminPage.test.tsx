import {screen} from '@testing-library/react';

import {AdminPage} from './AdminPage.js';
import {eciperayFooterFixture} from './tagsFixtures.js';
import {renderWithProviders} from './test/pageTestUtils.js';
import {
  adminLandingNavFixture,
  adminPageFixture,
} from './tranche2PageFixtures.js';

// Dedicated tests for the migrated AdminPage host module (#1023,
// DS #1137): sections render as link cards, the admin nav renders when
// supplied, and an empty section list renders the empty state.
describe('AdminPage', () => {
  test('renders the admin nav and section link cards', async () => {
    await renderWithProviders(
      <AdminPage
        footer={eciperayFooterFixture}
        adminNav={adminLandingNavFixture}
        sections={adminPageFixture.sections}
      />,
    );
    expect(screen.getByText('Admin')).toBeInTheDocument();
    expect(screen.getByRole('link', {name: /Tags/})).toHaveAttribute(
      'href',
      '/admin/tags',
    );
    expect(screen.getByRole('link', {name: /Data Quality/})).toHaveAttribute(
      'href',
      '/admin/data-quality',
    );
  });

  test('renders the empty state and no nav when neither is supplied', async () => {
    await renderWithProviders(<AdminPage sections={[]} />);
    expect(screen.getByText('No admin sections yet.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'When you add an admin section, I list it here so you can open it.',
      ),
    ).toBeInTheDocument();
  });
});
