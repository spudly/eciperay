import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './importImageFixtures.js';
import {ImportImagePage} from './ImportImagePage.js';

// Dedicated tests for the migrated ImportImagePage host module
// (#1002, DS #1137; per DS #1103 the page has its own test file):
// the host module is the full inlined copy of the DS page and
// renders it from the props passed straight through — the title,
// the two pick actions with their callbacks, the footer when the
// host supplies one, a host error as the error alert, the loading
// skeleton with the pick actions disabled while an import is in
// flight, and the duplicate-override action only when the host
// supplies its handler.

// The hosts' picker invocation, import mutation, and duplicate
// handling stay covered by web's ImportImagePage host test and
// native's ImportImageScreen test.
describe('ImportImagePage', () => {
  test('renders the title and both pick actions, and reports the pick intents', async () => {
    const onPickCamera = jest.fn();
    const onPickLibrary = jest.fn();
    await renderWithProviders(
      <ImportImagePage
        onPickCamera={onPickCamera}
        onPickLibrary={onPickLibrary}
      />,
    );
    expect(screen.getByText('Import from Image')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Take Photo'}));
    expect(onPickCamera).toHaveBeenCalledTimes(1);
    fireEvent.click(
      screen.getByRole('button', {name: 'Choose from Library'}),
    );
    expect(onPickLibrary).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole('button', {name: 'Import anyway'}),
    ).toBeNull();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <ImportImagePage
        footer={eciperayFooterFixture}
        onPickCamera={() => { /* noop */ }}
        onPickLibrary={() => { /* noop */ }}
      />,
    );
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('renders a host error as an alert', async () => {
    await renderWithProviders(
      <ImportImagePage
        error="Import failed"
        onPickCamera={() => { /* noop */ }}
        onPickLibrary={() => { /* noop */ }}
      />,
    );
    expect(screen.getByText('Import failed')).toBeInTheDocument();
  });

  test('renders the loading skeleton and disables the pick actions while an import is in flight', async () => {
    await renderWithProviders(
      <ImportImagePage
        loading
        onPickCamera={() => { /* noop */ }}
        onPickLibrary={() => { /* noop */ }}
      />,
    );
    expect(screen.getByRole('button', {name: 'Take Photo'})).toBeDisabled();
    expect(
      screen.getByRole('button', {name: 'Choose from Library'}),
    ).toBeDisabled();
  });

  test('renders the duplicate-override action only when the host supplies onImportAnyway, and reports the intent', async () => {
    const onImportAnyway = jest.fn();
    await renderWithProviders(
      <ImportImagePage
        onPickCamera={() => { /* noop */ }}
        onPickLibrary={() => { /* noop */ }}
        onImportAnyway={onImportAnyway}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Import anyway'}));
    expect(onImportAnyway).toHaveBeenCalledTimes(1);
  });
});
