import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './importUrlFixtures.js';
import {ImportUrlPage} from './ImportUrlPage.js';

// Dedicated tests for the migrated ImportUrlPage host module
// (#1005, DS #1137; per DS #1103 its own test file): the host
// module carries the full inlined page implementation —
// title and URL field with Import disabled on a blank URL, footer
// when supplied, a host error as the error alert, edits reported
// via onUrlChange, the entered URL submitted via onSubmit, and
// the loading label while an import is in flight. Hosts' import
// mutation and duplicate handling stay covered by web's host test
// and native's ImportUrlScreen test.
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

  test('submits through onSubmit when Enter is pressed in the URL field', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <ImportUrlPage
        url="https://example.com/recipe"
        onUrlChange={() => { /* noop */ }}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.keyDown(
      screen.getByPlaceholderText('https://example.com/recipe'),
      {key: 'Enter', code: 'Enter', keyCode: 13},
    );
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test('does not submit on Enter with a blank URL', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <ImportUrlPage
        url=""
        onUrlChange={() => { /* noop */ }}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.keyDown(
      screen.getByPlaceholderText('https://example.com/recipe'),
      {key: 'Enter', code: 'Enter', keyCode: 13},
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('does not submit on Enter while an import is loading', async () => {
    const onSubmit = jest.fn();
    await renderWithProviders(
      <ImportUrlPage
        loading
        url="https://example.com/recipe"
        onUrlChange={() => { /* noop */ }}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.keyDown(
      screen.getByPlaceholderText('https://example.com/recipe'),
      {key: 'Enter', code: 'Enter', keyCode: 13},
    );
    expect(onSubmit).not.toHaveBeenCalled();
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
