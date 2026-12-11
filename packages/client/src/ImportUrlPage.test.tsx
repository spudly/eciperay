import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './importUrlFixtures.js';
import {ImportUrlPage} from './ImportUrlPage.js';

// Dedicated tests for the migrated ImportUrlPage host module
// (#1005, DS #1137; per DS #1103 the page has its own test file):
// the host module renders the DS page view with the props passed
// straight through — the title and URL field with the Import
// action disabled on a blank URL; the footer when the host
// supplies one; a host error as the error alert; edits reported
// through onUrlChange and the entered URL submitted through
// onSubmit; and the loading label while an import is in flight.
// The hosts' import mutation and duplicate handling stay covered
// by web's ImportUrlPage host test and native's ImportUrlScreen
// test.
describe('ImportUrlPage', () => {
  test('renders the title and URL field, with Import disabled on a blank URL', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <ImportUrlPage url="" onUrlChange={() => { /* noop */ }} onSubmit={onSubmit} />,
    );
    expect(screen.getByText('Import from URL')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('https://example.com/recipe'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Import'})).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <ImportUrlPage
        footer={eciperayFooterFixture}
        url=""
        onUrlChange={() => { /* noop */ }}
        onSubmit={() => { /* noop */ }}
      />,
    );
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('renders a host error as an alert', async () => {
    await renderWithProviders(
      <ImportUrlPage
        error="Import failed"
        url="https://example.com/recipe"
        onUrlChange={() => { /* noop */ }}
        onSubmit={() => { /* noop */ }}
      />,
    );
    expect(screen.getByText('Import failed')).toBeInTheDocument();
  });

  test('reports edits through onUrlChange and submits through onSubmit', async () => {
    const onUrlChange = jest.fn();
    const onSubmit = jest.fn();
    await renderWithProviders(
      <ImportUrlPage
        url="https://example.com/recipe"
        onUrlChange={onUrlChange}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.change(
      screen.getByPlaceholderText('https://example.com/recipe'),
      {target: {value: 'https://example.com/other'}},
    );
    expect(onUrlChange).toHaveBeenCalledWith('https://example.com/other');
    fireEvent.click(screen.getByRole('button', {name: 'Import'}));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test('shows the loading label while an import is in flight', async () => {
    await renderWithProviders(
      <ImportUrlPage
        loading
        url="https://example.com/recipe"
        onUrlChange={() => { /* noop */ }}
        onSubmit={() => { /* noop */ }}
      />,
    );
    expect(screen.getByText('Importing…')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Import'})).toBeDisabled();
  });
});
