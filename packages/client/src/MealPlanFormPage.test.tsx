import {fireEvent, screen} from '@testing-library/react';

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
// (#1013, DS #1137): the host module renders the DS page view
// with props passed straight through — heading/title fallback,
// field values, kind prefixes, per-entry steppers in selection
// order, day fields, the Save plan submit rule, details-only
// mode, and the loading skeleton. Host form state, search, and
// save mutations stay covered by the hosts' own screen tests.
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

// Interaction coverage for the inlined view (fix round on PR #1231): the
// copied view's own callbacks — stepper changes, day edits, search, picker
// selection/removal — fire from the rendered controls, and the stepper/day
// fallbacks render without host overrides.
describe('MealPlanFormPage interactions', () => {
  test('stepper and day-field edits report through the callbacks', async () => {
    const onQuantityChange = jest.fn();
    const onRecipeServingsChange = jest.fn();
    const onRecipeServingsToEatChange = jest.fn();
    const onDayChange = jest.fn();
    await renderWithProviders(
      <MealPlanFormPage
        {...baseProps}
        onQuantityChange={onQuantityChange}
        onRecipeServingsChange={onRecipeServingsChange}
        onRecipeServingsToEatChange={onRecipeServingsToEatChange}
        onDayChange={onDayChange}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Quantity · Sunday Chicken Dinner',
      }),
    );
    expect(onQuantityChange).toHaveBeenCalledWith('meal:sunday-dinner', 2);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Servings to cook · Creamy Tuscan Garlic Chicken',
      }),
    );
    expect(onRecipeServingsChange).toHaveBeenCalledWith('tuscan-chicken', 7);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Servings to eat · Creamy Tuscan Garlic Chicken',
      }),
    );
    expect(onRecipeServingsToEatChange).toHaveBeenCalledWith(
      'tuscan-chicken',
      7,
    );
    const dayField = screen.getAllByPlaceholderText('YYYY-MM-DD')[2];
    if (!dayField) throw new Error('missing day field');
    fireEvent.change(dayField, {target: {value: '2026-10-21'}});
    expect(onDayChange).toHaveBeenCalledWith(
      'meal:sunday-dinner',
      '2026-10-21',
    );
  });

  test('search edits, result selection, and chip removal report through the picker callbacks', async () => {
    const onSearchTextChange = jest.fn();
    const onSelectEntry = jest.fn();
    const onRemoveEntry = jest.fn();
    await renderWithProviders(
      <MealPlanFormPage
        {...baseProps}
        searchResults={fixture.entryOptions}
        onSearchTextChange={onSearchTextChange}
        onSelectEntry={onSelectEntry}
        onRemoveEntry={onRemoveEntry}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText('Search meals & recipes…'), {
      target: {value: 'pep'},
    });
    expect(onSearchTextChange).toHaveBeenCalledWith('pep');
    fireEvent.click(screen.getByText('Meal · Taco Night'));
    expect(onSelectEntry).toHaveBeenCalledWith('meal:taco-night');
    fireEvent.click(
      screen.getByLabelText('Remove Meal · Sunday Chicken Dinner'),
    );
    expect(onRemoveEntry).toHaveBeenCalledWith('meal:sunday-dinner');
  });

  test('steppers and day fields fall back without host overrides', async () => {
    await renderWithProviders(
      <MealPlanFormPage
        {...baseProps}
        quantityByKey={{}}
        servingsByRecipeId={{}}
        servingsToEatByRecipeId={{}}
        dayByKey={undefined}
        selectedEntries={[
          {
            key: 'recipe:mystery',
            kind: 'recipe',
            title: 'Mystery Recipe',
            recipeId: 'mystery',
          },
          {key: 'meal:plain', kind: 'meal', title: 'Plain Meal'},
        ]}
      />,
    );
    expect(
      screen.getByText('Servings to cook · Mystery Recipe'),
    ).toBeInTheDocument();
    expect(screen.getByText('Quantity · Plain Meal')).toBeInTheDocument();
  });

  test('a recipe-kind entry without a recipe id renders quantity and day only', async () => {
    await renderWithProviders(
      <MealPlanFormPage
        {...baseProps}
        selectedEntries={[
          {key: 'recipe:unlinked', kind: 'recipe', title: 'Unlinked Recipe'},
        ]}
      />,
    );
    expect(screen.getByText('Quantity · Unlinked Recipe')).toBeInTheDocument();
    expect(
      screen.queryByText('Servings to cook · Unlinked Recipe'),
    ).not.toBeInTheDocument();
  });

  test('renders the save error alert when the host reports one', async () => {
    await renderWithProviders(
      <MealPlanFormPage {...baseProps} error="That plan could not be saved." />,
    );
    expect(screen.getByText('That plan could not be saved.')).toBeInTheDocument();
  });
});

describe('MealPlanFormPage branch coverage', () => {
  test('renders selected entries without day fields when onDayChange is omitted', async () => {
    await renderWithProviders(
      <MealPlanFormPage {...baseProps} onDayChange={undefined} />,
    );
    expect(
      screen.queryByText('Day · Sunday Chicken Dinner'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Quantity · Sunday Chicken Dinner')).toBeInTheDocument();
  });

  test('details-only loading renders the skeleton without the picker box', async () => {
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
        loading
      />,
    );
    expect(screen.queryByText('Save plan')).not.toBeInTheDocument();
  });
});
