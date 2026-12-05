import {screen} from '@testing-library/react';

import {renderWithProviders} from '../test/testUtils.js';

import {AdminPage} from './AdminPage.js';

describe('AdminPage (#842)', () => {
  test('links to both admin sections', async () => {
    await renderWithProviders(<AdminPage />);
    expect(
      screen.getByRole('heading', {name: 'Admin'}),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Tags'})).toHaveAttribute(
      'href',
      '/tags',
    );
    expect(screen.getByRole('link', {name: 'Data Quality'})).toHaveAttribute(
      'href',
      '/admin/data-quality',
    );
  });
});
