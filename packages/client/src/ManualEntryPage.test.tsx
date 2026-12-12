import {screen} from '@testing-library/react';
import {Text} from 'tamagui';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './manualEntryFixtures.js';
import {ManualEntryPage} from './ManualEntryPage.js';

const RECIPE_FORM_LABEL = 'Recipe form';

// Dedicated tests for the migrated ManualEntryPage host module
// (#1008, DS #1137; per DS #1103 the page has its own test file):
// the host module renders the DS page view with the props
// passed straight through — the "Manual Entry" heading (from
// the voice object), the host-composed form in the content
// slot, and the footer when the host supplies one. The hosts'
// create mutation and post-create image upload stay covered by
// web's ManualEntryPage host test and native's
// ManualEntryScreen test.
describe('ManualEntryPage', () => {
  test('renders the heading and its children', async () => {
    await renderWithProviders(
      <ManualEntryPage>
        <Text>{RECIPE_FORM_LABEL}</Text>
      </ManualEntryPage>,
    );
    expect(screen.getByText('Manual Entry')).toBeInTheDocument();
    expect(screen.getByText('Recipe form')).toBeInTheDocument();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <ManualEntryPage footer={eciperayFooterFixture}>
        <Text>{RECIPE_FORM_LABEL}</Text>
      </ManualEntryPage>,
    );
    expect(screen.getByText('Manual Entry')).toBeInTheDocument();
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });
});
