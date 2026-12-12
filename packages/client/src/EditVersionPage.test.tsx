import {screen} from '@testing-library/react';
import {Text} from 'tamagui';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './editVersionFixtures.js';
import {EditVersionPage} from './EditVersionPage.js';

const RECIPE_FORM_LABEL = 'Recipe form';

// Dedicated tests for the migrated EditVersionPage host module
// (#999, DS #1137; per DS #1103 the page has its own test file):
// the host module renders the DS page view with the props
// passed straight through — the "Edit Draft (vN)" heading, the
// change summary, the imported-draft banner, the host-composed
// form in the content slot, and the footer when the host
// supplies one. The edit-name field (#964) renders only when
// the host supplies its change callback, and the not-editable
// state renders the error and back link instead of the form.
// The hosts' data fetching and save mutations stay covered by
// web's EditVersionPage host test and native's
// EditVersionScreen test.
describe('EditVersionPage', () => {
  test('renders the heading, change summary, banner, and its children', async () => {
    await renderWithProviders(
      <EditVersionPage
        versionNumber={2}
        changeSummary="Reduced sugar and added citrus."
        showImportBanner
        parentVersionNumber={1}
      >
        <Text>{RECIPE_FORM_LABEL}</Text>
      </EditVersionPage>,
    );
    expect(screen.getByText('Edit Draft (v2)')).toBeInTheDocument();
    expect(
      screen.getByText('Reduced sugar and added citrus.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Editing draft (v2) based on imported v1.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Recipe form')).toBeInTheDocument();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <EditVersionPage versionNumber={2} footer={eciperayFooterFixture}>
        <Text>{RECIPE_FORM_LABEL}</Text>
      </EditVersionPage>,
    );
    expect(screen.getByText('Edit Draft (v2)')).toBeInTheDocument();
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });

  test('renders the edit-name field only when the host supplies its callback', async () => {
    await renderWithProviders(
      <EditVersionPage versionNumber={2} editName="Ignored name">
        <Text>{RECIPE_FORM_LABEL}</Text>
      </EditVersionPage>,
    );
    expect(
      screen.queryByLabelText('Edit name (optional)'),
    ).not.toBeInTheDocument();

    await renderWithProviders(
      <EditVersionPage
        versionNumber={2}
        editName="Less sugar"
        onEditNameChange={() => { /* noop */ }}
      >
        <Text>{RECIPE_FORM_LABEL}</Text>
      </EditVersionPage>,
    );
    expect(screen.getByLabelText('Edit name (optional)')).toHaveValue(
      'Less sugar',
    );
    expect(
      screen.getByText(
        'For version history only — this name is not part of the public recipe.',
      ),
    ).toBeInTheDocument();
  });

  test('renders the not-editable state instead of its children', async () => {
    await renderWithProviders(
      <EditVersionPage versionNumber={1} notEditable backHref="/recipes/1">
        <Text>{RECIPE_FORM_LABEL}</Text>
      </EditVersionPage>,
    );
    expect(
      screen.getByText('This version can no longer be edited.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Recipe form')).not.toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Back to recipe'})).toHaveAttribute(
      'href',
      '/recipes/1',
    );
  });
});
