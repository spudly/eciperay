import {screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {mealPlanFormFixture} from './mealPlanFormFixtures.js';
import {MealPlanFormPage, type MealPlanFormPageProps} from './MealPlanFormPage.js';

const fixture = mealPlanFormFixture;

const noop = () => {
  /* noop */
};

const tacoNightEntry = fixture.entryOptions.find(
  entry => entry.key === 'meal:taco-night',
);
if (!tacoNightEntry) {
  throw new Error('mealPlanFormFixture is missing the meal:taco-night entry');
}

const baseProps: MealPlanFormPageProps = {
  title: fixture.title,
  onTitleChange: noop,
  notes: fixture.notes,
  onNotesChange: noop,
  startsOn: fixture.startsOn,
  onStartsOnChange: noop,
  endsOn: fixture.endsOn,
  onEndsOnChange: noop,
  searchText: fixture.searchText,
  onSearchTextChange: noop,
  searchResults: [tacoNightEntry],
  selectedEntries: fixture.selectedEntries,
  quantityByKey: fixture.quantityByKey,
  servingsByRecipeId: fixture.servingsByRecipeId,
  servingsToEatByRecipeId: fixture.servingsToEatByRecipeId,
  dayByKey: fixture.dayByKey,
  onSelectEntry: noop,
  onRemoveEntry: noop,
  onQuantityChange: noop,
  onRecipeServingsChange: noop,
  onRecipeServingsToEatChange: noop,
  onDayChange: noop,
  onSubmit: noop,
};

// Dedicated tests for the migrated MealPlanFormPage host module
// (#1013, DS #1137; the DS page's coverage is its manual test
// steps, MealPlanFormPage.test.steps.md cases 5–6), written
// directly in the client package's Jest setup
// (renderWithProviders from pageTestUtils, jest-dom matchers):
// the host module renders the DS page view with the props
// passed straight through — the heading is the title value
// (falling back to "Meal plan" while empty), the fields carry
// their values, the picker's result and selected rows carry
// the kind prefixes, the per-entry steppers render in
// selection order (quantity for every entry, cook/eat only for
// recipes), the day fields show the set day and blank where
// none is set, the submit rule shows in the Save plan button's
// disabled state, details-only mode drops the entries section
// and its submit clause, and loading swaps the whole form for
// its skeleton with no controls. The hosts' form state,
// search, and save mutations stay covered by web's
// MealPlanEditPage test and native's MealPlanEditScreen test.
describe('MealPlanFormPage', () => {
  test('renders the heading as the title, with the fields carrying their values', async () => {
    await renderWithProviders(<MealPlanFormPage {...baseProps} />);
    expect(screen.getByText('Week of October 19')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Week of October 19')).toBeInTheDocument();
    expect(
      screen.getByDisplayValue('School nights need the fast recipes.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Starts on')).toHaveValue('2026-10-19');
    expect(screen.getByDisplayValue('2026-10-25')).toBeInTheDocument();
    expect(screen.getByText('Meals & recipes')).toBeInTheDocument();
  });

  test('heads the form as Meal plan while the title is empty', async () => {
    await renderWithProviders(<MealPlanFormPage {...baseProps} title="   " />);
    expect(screen.getByText('Meal plan')).toBeInTheDocument();
  });

  test('renders search results and selected entries with their kind prefixes', async () => {
    await renderWithProviders(<MealPlanFormPage {...baseProps} />);
    expect(screen.getByText('Meal · Taco Night')).toBeInTheDocument();
    expect(
      screen.getByText('Meal · Sunday Chicken Dinner'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Recipe · Creamy Tuscan Garlic Chicken'),
    ).toBeInTheDocument();
  });

  test('renders per-entry steppers in selection order: quantity for all, cook and eat only for recipes', async () => {
    await renderWithProviders(<MealPlanFormPage {...baseProps} />);
    const quantityMeal = screen.getByText('Quantity · Sunday Chicken Dinner');
    const quantityRecipe = screen.getByText(
      'Quantity · Creamy Tuscan Garlic Chicken',
    );
    const cookRecipe = screen.getByText(
      'Servings to cook · Creamy Tuscan Garlic Chicken',
    );
    const eatRecipe = screen.getByText(
      'Servings to eat · Creamy Tuscan Garlic Chicken',
    );
    expect(
      screen.queryByText('Servings to cook · Sunday Chicken Dinner'),
    ).not.toBeInTheDocument();
    expect(
      quantityMeal.compareDocumentPosition(quantityRecipe) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      quantityRecipe.compareDocumentPosition(cookRecipe) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      cookRecipe.compareDocumentPosition(eatRecipe) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test('renders a day field per selected entry, showing the set day and blank where none is set', async () => {
    await renderWithProviders(<MealPlanFormPage {...baseProps} />);
    expect(screen.getByText('Day · Sunday Chicken Dinner')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2026-10-20')).toBeInTheDocument();
    expect(
      screen.getByText('Day · Classic Stuffed Peppers'),
    ).toBeInTheDocument();
  });

  test('the submit rule: Save plan disables without a selection and while saving, enables with a title plus a selection', async () => {
    const {unmount} = await renderWithProviders(
      <MealPlanFormPage {...baseProps} selectedEntries={[]} />,
    );
    expect(screen.getByRole('button', {name: 'Save plan'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    unmount();
    const ready = await renderWithProviders(<MealPlanFormPage {...baseProps} />);
    expect(ready.getByRole('button', {name: 'Save plan'})).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    ready.unmount();
    await renderWithProviders(<MealPlanFormPage {...baseProps} isSaving />);
    expect(screen.getByRole('button', {name: 'Save plan'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('details-only mode renders no entries section and its submit rule is the title alone', async () => {
    await renderWithProviders(
      <MealPlanFormPage
        title={fixture.title}
        onTitleChange={noop}
        notes={fixture.notes}
        onNotesChange={noop}
        startsOn={fixture.startsOn}
        onStartsOnChange={noop}
        endsOn={fixture.endsOn}
        onEndsOnChange={noop}
        onSubmit={noop}
      />,
    );
    expect(screen.queryByText('Meals & recipes')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Meal · Sunday Chicken Dinner'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Save plan'})).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('loading renders the skeleton with no controls and no real content', async () => {
    await renderWithProviders(<MealPlanFormPage {...baseProps} loading />);
    expect(
      screen.queryByDisplayValue('Week of October 19'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Save plan')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Meal · Sunday Chicken Dinner'),
    ).not.toBeInTheDocument();
  });
});
