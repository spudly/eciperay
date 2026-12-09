import React from 'react';

import {renderWithProviders} from '../__tests__/testUtils';

import {addRecipeMenuFixture} from './addRecipeMenuFixtures';
import {AddRecipeMenuPage} from './AddRecipeMenuPage';

// Adapted from the DS page's voice test (#992 migration): the page
// title renders from the voice object (the host voice's
// addRecipeMenuPage.title is "Add Recipe"), and each option renders
// as a link carrying its href.
describe('AddRecipeMenuPage', () => {
  test('renders its title from the voice object', async () => {
    const {getByText} = await renderWithProviders(
      <AddRecipeMenuPage options={[]} />,
    );
    expect(getByText('Add Recipe')).toBeTruthy();
  });

  test('renders each option as a link with its href', async () => {
    const {getByRole} = await renderWithProviders(
      <AddRecipeMenuPage options={addRecipeMenuFixture.options} />,
    );
    expect(
      getByRole('link', {
        name: 'Create manually, Type in a recipe from scratch.',
      }),
    ).toBeTruthy();
    expect(
      getByRole('link', {
        name: "Generate, Describe what you want and I'll draft it.",
      }),
    ).toBeTruthy();
  });
});
