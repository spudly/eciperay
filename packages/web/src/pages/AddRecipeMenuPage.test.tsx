import {screen} from '@testing-library/react';

import {renderWithProviders} from '../test/testUtils.js';

import {addRecipeMenuFixture} from './addRecipeMenuFixtures.js';
import {AddRecipeMenuPage} from './AddRecipeMenuPage.js';

// Adapted from the DS page's voice test (#992 migration): the page
// title renders from the voice object (the host voice's
// addRecipeMenuPage.title is "Add Recipe"), and each option renders
// as a link carrying its href. On web the link's accessible name is
// derived from the anchor's content (title + description, no comma
// separator) — the comma-joined "title, description" label is the
// DS OptionCard's native LinkOverlay form. This is the page's only
// host test (one host copy per migrated page); native's AddScreen
// test covers the native form.
describe('AddRecipeMenuPage', () => {
  test('renders its title from the voice object', async () => {
    await renderWithProviders(<AddRecipeMenuPage options={[]} />);
    expect(screen.getByText('Add Recipe')).toBeInTheDocument();
  });

  test('renders each option as a link with its href', async () => {
    await renderWithProviders(
      <AddRecipeMenuPage options={addRecipeMenuFixture.options} />,
    );
    expect(
      screen.getByRole('link', {
        name: 'Create manually Type in a recipe from scratch.',
      }),
    ).toHaveAttribute('href', '/recipes/new/manual');
    expect(
      screen.getByRole('link', {
        name: "Generate Describe what you want and I'll draft it.",
      }),
    ).toHaveAttribute('href', '/recipes/new/ai');
  });
});
