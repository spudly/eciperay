import {screen} from '@testing-library/react';

import {renderWithProviders} from '../test/testUtils.js';

import {AdminPage} from './AdminPage.js';

describe('AdminPage (#842, #943)', () => {
  test('renders the DS page with the admin nav, Admin current', async () => {
    await renderWithProviders(<AdminPage />);
    // The shared admin section nav (#943): all three admin pages
    // carry the same tabs, and the landing page's own tab is the
    // current page.
    expect(screen.getByRole('link', {name: 'Admin'})).toHaveAttribute(
      'href',
      '/admin',
    );
    expect(screen.getByRole('link', {name: 'Admin'})).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', {name: 'Tags'})).toHaveAttribute(
      'href',
      '/tags',
    );
    expect(screen.getByRole('link', {name: 'Data Quality'})).toHaveAttribute(
      'href',
      '/admin/data-quality',
    );
    expect(screen.getByRole('link', {name: 'Users'})).toHaveAttribute(
      'href',
      '/admin/users',
    );
  });

  test('renders both sections as link cards with their descriptions', async () => {
    await renderWithProviders(<AdminPage />);
    // Each section entry is a DS link card (#943): the whole card
    // is a real link whose accessible name carries the label and
    // its description, so the entries read as links at rest.
    expect(
      screen.getByRole('link', {
        name: 'Tags Manage the tags recipes are organized with.',
      }),
    ).toHaveAttribute('href', '/tags');
    expect(
      screen.getByRole('link', {
        name: 'Data Quality Work the queue of recipes with missing data or warnings.',
      }),
    ).toHaveAttribute('href', '/admin/data-quality');
    expect(
      screen.getByRole('link', {
        name: 'Users Grant or remove the Admin and QA roles on accounts.',
      }),
    ).toHaveAttribute('href', '/admin/users');
  });
});
