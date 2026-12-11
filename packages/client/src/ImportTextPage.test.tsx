import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './importTextFixtures.js';
import {ImportTextPage} from './ImportTextPage.js';

// Dedicated tests for the migrated ImportTextPage host module
// (#1004, DS #1137; per DS #1103 the page has its own test file):
// the host module renders the DS page view with the props passed
// straight through — the title, hint, and paste field with the
// Import action disabled on blank text; the footer when the host
// supplies one; a host error as the error alert; the host's
// initialText seeded into the field and reported at submit; and
// the loading label while an import is in flight. The hosts'
// import mutation and duplicate handling stay covered by web's
// ImportTextPage host test and native's ImportTextScreen test.
describe('ImportTextPage', () => {
  test('renders the title, hint, and paste field, with Import disabled on blank text', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(<ImportTextPage onSubmit={onSubmit} />);
    expect(screen.getByText('Import from text')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Paste a recipe from Word, a web page, or any rich text source.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Paste your recipe here…'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Import'})).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <ImportTextPage footer={eciperayFooterFixture} onSubmit={() => { /* noop */ }} />,
    );
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('renders a host error as an alert', async () => {
    await renderWithProviders(
      <ImportTextPage error="Import failed" onSubmit={() => { /* noop */ }} />,
    );
    expect(screen.getByText('Import failed')).toBeInTheDocument();
  });

  test('seeds the field from initialText and reports that text at submit', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <ImportTextPage
        initialText={'Pasta\n\nBoil water.'}
        onSubmit={onSubmit}
      />,
    );
    // The DS TextAreaField renders the seeded text as the
    // textarea's content (not its value attribute), so assert
    // on the field's text content; the submit assertion below
    // is the exact contract check.
    expect(
      screen.getByPlaceholderText('Paste your recipe here…').textContent,
    ).toContain('Pasta');
    fireEvent.click(screen.getByRole('button', {name: 'Import'}));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('Pasta\n\nBoil water.');
  });

  test('shows the loading label while an import is in flight', async () => {
    await renderWithProviders(
      <ImportTextPage initialText="Pasta" loading onSubmit={() => { /* noop */ }} />,
    );
    expect(screen.getByText('Importing…')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Import'})).toBeDisabled();
  });
});
