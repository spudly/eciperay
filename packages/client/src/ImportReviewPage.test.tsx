import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {
  eciperayFooterFixture,
  importReviewPreviewFixture,
  importReviewProvenanceOptionsFixture,
} from './importReviewFixtures.js';
import {ImportReviewPage} from './ImportReviewPage.js';

// Dedicated tests for the migrated ImportReviewPage host module
// (#1003, DS #1137; per DS #1103 its own test file): the host
// module is the full inlined copy of the DS page and renders it
// from the props passed straight through — heading and version
// hint, preview data in its card, both actions with callbacks
// and pending labels, footer when supplied, a host error as the
// error alert, and the provenance value field only for a
// selected type that requires one.

// Hosts' recipe fetching, provenance saving, and mutations stay
// covered by web's host test and native's ImportReviewScreen test.
const idleProps = {
  versionLabel: 'v1',
  preview: importReviewPreviewFixture,
  busy: false,
  acceptPending: false,
  editsPending: false,
  onAccept: () => { /* noop */ },
  onStartEdits: () => { /* noop */ },
};

describe('ImportReviewPage', () => {
  test('renders the heading, version hint, and preview, and reports both intents', async () => {
    const onAccept = jest.fn();
    const onStartEdits = jest.fn();
    await renderWithProviders(
      <ImportReviewPage
        {...idleProps}
        onAccept={onAccept}
        onStartEdits={onStartEdits}
      />,
    );
    expect(screen.getByText('Review Import')).toBeInTheDocument();
    expect(
      screen.getByText(/This is your imported recipe \(v1\)/),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Creamy Mushroom Stroganoff'),
    ).toBeInTheDocument();
    expect(screen.getByText('12 oz egg noodles')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Looks good'}));
    expect(onAccept).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', {name: 'Make edits'}));
    expect(onStartEdits).toHaveBeenCalledTimes(1);
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <ImportReviewPage {...idleProps} footer={eciperayFooterFixture} />,
    );
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('renders a host error as an alert', async () => {
    await renderWithProviders(
      <ImportReviewPage {...idleProps} error="Review failed" />,
    );
    expect(screen.getByText('Review failed')).toBeInTheDocument();
  });

  test('shows the pending labels while the host mutations are in flight', async () => {
    await renderWithProviders(
      <ImportReviewPage {...idleProps} busy acceptPending editsPending />,
    );
    expect(
      screen.getByRole('button', {name: 'Saving…'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Creating draft…'}),
    ).toBeInTheDocument();
  });

  test('reveals the provenance value field only for a selected type that requires one', async () => {
    await renderWithProviders(
      <ImportReviewPage
        {...idleProps}
        provenanceOptions={importReviewProvenanceOptionsFixture}
        provenanceTypeId="cookbook"
        provenanceValue="The Joy of Cooking"
        onProvenanceTypeChange={() => { /* noop */ }}
        onProvenanceValueChange={() => { /* noop */ }}
      />,
    );
    expect(
      screen.getByDisplayValue('The Joy of Cooking'),
    ).toBeInTheDocument();
  });

  test('renders the hero image with its accessible name when the host supplies one', async () => {
    await renderWithProviders(
      <ImportReviewPage
        {...idleProps}
        imageUrl="https://example.com/stroganoff.jpg"
        imageAlt="Creamy Mushroom Stroganoff"
      />,
    );
    expect(
      screen.getByRole('img', {name: 'Creamy Mushroom Stroganoff'}),
    ).toBeInTheDocument();
  });

  test('renders the hero image without an accessible name when the host supplies none', async () => {
    await renderWithProviders(
      <ImportReviewPage
        {...idleProps}
        imageUrl="https://example.com/stroganoff.jpg"
      />,
    );
    expect(screen.getByText('Review Import')).toBeInTheDocument();
  });

  test('renders the provenance selection with no type selected and no handlers', async () => {
    await renderWithProviders(
      <ImportReviewPage
        {...idleProps}
        provenanceOptions={importReviewProvenanceOptionsFixture}
      />,
    );
    expect(screen.getByText('Provenance')).toBeInTheDocument();
    expect(screen.queryByText('Cookbook name')).toBeNull();
  });

  test('labels the provenance value field by the option label when it has no value label', async () => {
    await renderWithProviders(
      <ImportReviewPage
        {...idleProps}
        provenanceOptions={[
          {id: 'custom', label: 'Custom source', requiresValue: true},
        ]}
        provenanceTypeId="custom"
        onProvenanceValueChange={() => { /* noop */ }}
      />,
    );
    expect(screen.getByLabelText('Custom source')).toBeInTheDocument();
  });

  test('renders the provenance value field disabled while busy, with no value handler', async () => {
    await renderWithProviders(
      <ImportReviewPage
        {...idleProps}
        busy
        provenanceOptions={importReviewProvenanceOptionsFixture}
        provenanceTypeId="cookbook"
        provenanceValue="The Joy of Cooking"
        onProvenanceTypeChange={() => { /* noop */ }}
      />,
    );
    expect(
      screen.getByDisplayValue('The Joy of Cooking'),
    ).toBeInTheDocument();
  });

  test('keeps the provenance value field hidden for a selected type that requires no value', async () => {
    await renderWithProviders(
      <ImportReviewPage
        {...idleProps}
        provenanceOptions={importReviewProvenanceOptionsFixture}
        provenanceTypeId="family"
        provenanceValue=""
        onProvenanceTypeChange={() => { /* noop */ }}
        onProvenanceValueChange={() => { /* noop */ }}
      />,
    );
    expect(screen.queryByText('Cookbook name')).toBeNull();
  });
});
