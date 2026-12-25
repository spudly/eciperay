import {screen} from '@testing-library/react';
import {Text} from 'tamagui';

import {renderWithProviders} from './test/pageTestUtils.js';
import {eciperayFooterFixture} from './editRecipeFixtures.js';
import {EditRecipePage} from './EditRecipePage.js';

const RECIPE_FORM_LABEL = 'Recipe form';

// Dedicated tests for the migrated EditRecipePage host module
// (#998, DS #1137; per DS #1103 the page has its own test file):
// the host module is the full inlined copy of the DS page —
// the "Edit Recipe" heading, the
// host-composed form in the content slot, and the footer when
// the host supplies one. The hosts' data fetching and save
// mutations stay covered by web's EditRecipePage host test and
// native's EditRecipeScreen test.
describe('EditRecipePage', () => {
  test('renders the heading and its children', async () => {
    await renderWithProviders(
      <EditRecipePage>
        <Text>{RECIPE_FORM_LABEL}</Text>
      </EditRecipePage>,
    );
    expect(screen.getByText('Edit Recipe')).toBeInTheDocument();
    expect(screen.getByText('Recipe form')).toBeInTheDocument();
  });

  test('renders the footer when the host supplies footer data', async () => {
    await renderWithProviders(
      <EditRecipePage footer={eciperayFooterFixture}>
        <Text>{RECIPE_FORM_LABEL}</Text>
      </EditRecipePage>,
    );
    expect(screen.getByText('Edit Recipe')).toBeInTheDocument();
    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });
});
