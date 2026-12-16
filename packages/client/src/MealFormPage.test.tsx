import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {mealFormFixture} from './mealFormFixtures.js';
import {MealFormPage, type MealFormPageProps} from './MealFormPage.js';

const fixture = mealFormFixture;

const noop = () => {
  /* noop */
};

const baseProps: MealFormPageProps = {
  title: fixture.title,
  onTitleChange: noop,
  notes: fixture.notes,
  onNotesChange: noop,
  searchText: '',
  onSearchTextChange: noop,
  searchResults: [],
  selectedRecipes: fixture.selectedRecipes,
  servingsByRecipeId: fixture.servingsByRecipeId,
  servingsToEatByRecipeId: fixture.servingsToEatByRecipeId,
  onSelectRecipe: noop,
  onRemoveRecipe: noop,
  onServingsChange: noop,
  onServingsToEatChange: noop,
  onSubmit: noop,
};

// Dedicated tests for the migrated MealFormPage host module (#1011, DS #1137;
// per DS #1103 the page has its own test file), written directly in the client
// package's Jest setup (renderWithProviders from pageTestUtils, jest-dom
// matchers): the host module renders the DS page view with the props passed
// straight through — the heading is the title value (falling back to "Meal"
// while empty), the fields carry their values, the picker's result rows carry
// the recipe's own servings detail and the selection renders as removable
// chips, the per-recipe cook/eat steppers render in selection order, the
// ingredients section renders only on the host's two-callback opt-in, the
// submit rule shows in the Save button's disabled state, and loading swaps the

// whole form for its skeleton with no controls.
// The hosts' form state, search, and save mutations stay covered by web's
// MealEditPage test and native's MealEditScreen test.
describe('MealFormPage', () => {
  test('renders the heading as the title, with the fields carrying their values', async () => {
    await renderWithProviders(<MealFormPage {...baseProps} />);
    expect(screen.getByText('Sunday Chicken Dinner')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Sunday Chicken Dinner')).toBeInTheDocument();
    expect(
      screen.getByDisplayValue('The kids asked for the Tuscan chicken again.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Recipes')).toBeInTheDocument();
  });

  test('heads the form as Meal while the title is empty', async () => {
    await renderWithProviders(<MealFormPage {...baseProps} title="   " />);
    expect(screen.getByText('Meal')).toBeInTheDocument();
  });

  test('renders search results with the servings detail and the selection as removable chips', async () => {
    await renderWithProviders(
      <MealFormPage
        {...baseProps}
        searchText="pep"
        searchResults={[
          {id: 'stuffed-peppers', label: 'Classic Stuffed Peppers', servings: 6},
        ]}
      />,
    );
    expect(screen.getByText('Classic Stuffed Peppers')).toBeInTheDocument();
    expect(screen.getByText('6 servings')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Remove Creamy Tuscan Garlic Chicken'),
    ).toBeInTheDocument();
  });

  test('renders per-recipe steppers in selection order, cook before eat', async () => {
    await renderWithProviders(<MealFormPage {...baseProps} />);
    const cookTuscan = screen.getByText(
      'Servings to cook · Creamy Tuscan Garlic Chicken',
    );
    const eatTuscan = screen.getByText(
      'Servings to eat · Creamy Tuscan Garlic Chicken',
    );
    const cookBrownies = screen.getByText(
      'Servings to cook · Fudgy Brownies',
    );
    expect(
      cookTuscan.compareDocumentPosition(eatTuscan) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      eatTuscan.compareDocumentPosition(cookBrownies) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test('the submit rule: Save meal disables without a selection and while saving, enables with a title plus a selection', async () => {
    const {unmount} = await renderWithProviders(
      <MealFormPage {...baseProps} selectedRecipes={[]} />,
    );
    expect(screen.getByRole('button', {name: 'Save meal'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    unmount();
    const ready = await renderWithProviders(<MealFormPage {...baseProps} />);
    expect(
      ready.getByRole('button', {name: 'Save meal'}),
    ).not.toHaveAttribute('aria-disabled', 'true');
    ready.unmount();
    await renderWithProviders(<MealFormPage {...baseProps} isSaving />);
    expect(screen.getByRole('button', {name: 'Save meal'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('renders the ingredients section only on the full two-callback opt-in', async () => {
    const closed = await renderWithProviders(<MealFormPage {...baseProps} />);
    expect(screen.queryByText('Add ingredient')).not.toBeInTheDocument();
    closed.unmount();
    const halfOpen = await renderWithProviders(
      <MealFormPage {...baseProps} onAddIngredient={noop} />,
    );
    expect(screen.queryByText('Add ingredient')).not.toBeInTheDocument();
    halfOpen.unmount();
    await renderWithProviders(
      <MealFormPage
        {...baseProps}
        ingredients={fixture.ingredients}
        onAddIngredient={noop}
        onRemoveIngredient={noop}
        onIngredientChange={noop}
      />,
    );
    expect(screen.getByText('Ingredients')).toBeInTheDocument();
    expect(screen.getByText('Olive oil — Quantity')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1/2')).toBeInTheDocument();
    expect(screen.getByText('Add ingredient')).toBeInTheDocument();
    expect(screen.getAllByText('Remove ingredient').length).toBeGreaterThan(0);
  });

  test('a named direct ingredient alone satisfies the submit rule; a blank one does not', async () => {
    const named = await renderWithProviders(
      <MealFormPage
        {...baseProps}
        selectedRecipes={[]}
        ingredients={fixture.ingredients}
        onAddIngredient={noop}
        onIngredientChange={noop}
      />,
    );
    expect(
      named.getByRole('button', {name: 'Save meal'}),
    ).not.toHaveAttribute('aria-disabled', 'true');
    named.unmount();
    await renderWithProviders(
      <MealFormPage
        {...baseProps}
        selectedRecipes={[]}
        ingredients={[
          {
            id: 'i1',
            name: '  ',
            quantity: '',
            unit: '',
            servings: '',
            servingsToEat: '',
          },
        ]}
        onAddIngredient={noop}
        onIngredientChange={noop}
      />,
    );
    expect(screen.getByRole('button', {name: 'Save meal'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('loading renders the skeleton with no controls and no real content', async () => {
    await renderWithProviders(<MealFormPage {...baseProps} loading />);
    expect(
      screen.queryByDisplayValue('Sunday Chicken Dinner'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Save meal')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Creamy Tuscan Garlic Chicken'),
    ).not.toBeInTheDocument();
  });
});

// Interaction coverage for the inlined view (fix round on PR #1231): the
// copied view's own callbacks — ingredient field edits, the remove/add
// actions, and the servings steppers — fire from the rendered controls.
const firstField = (placeholder: string): HTMLElement => {
  const field = screen.getAllByPlaceholderText(placeholder)[0];
  if (!field) throw new Error(`missing field: ${placeholder}`);
  return field;
};

describe('MealFormPage interactions', () => {
  test('ingredient field edits and remove report through the callbacks', async () => {
    const onIngredientChange = jest.fn();
    const onRemoveIngredient = jest.fn();
    const onAddIngredient = jest.fn();
    await renderWithProviders(
      <MealFormPage
        {...baseProps}
        ingredients={fixture.ingredients}
        onAddIngredient={onAddIngredient}
        onRemoveIngredient={onRemoveIngredient}
        onIngredientChange={onIngredientChange}
      />,
    );
    fireEvent.change(firstField('Ingredient name'), {
      target: {value: 'Avocado oil'},
    });
    expect(onIngredientChange).toHaveBeenCalledWith('ing-olive-oil', {
      name: 'Avocado oil',
    });
    fireEvent.change(firstField('Quantity'), {
      target: {value: '1'},
    });
    expect(onIngredientChange).toHaveBeenCalledWith('ing-olive-oil', {
      quantity: '1',
    });
    fireEvent.change(firstField('Unit (e.g. cups)'), {
      target: {value: 'oz'},
    });
    expect(onIngredientChange).toHaveBeenCalledWith('ing-olive-oil', {
      unit: 'oz',
    });
    fireEvent.change(
      firstField('Servings this entry covers'),
      {target: {value: '2'}},
    );
    expect(onIngredientChange).toHaveBeenCalledWith('ing-olive-oil', {
      servings: '2',
    });
    fireEvent.change(
      firstField('Servings to eat this entry covers'),
      {target: {value: '1'}},
    );
    expect(onIngredientChange).toHaveBeenCalledWith('ing-olive-oil', {
      servingsToEat: '1',
    });
    fireEvent.click(
      screen.getByRole('button', {name: 'Remove Olive oil'}),
    );
    expect(onRemoveIngredient).toHaveBeenCalledWith('ing-olive-oil');
    fireEvent.click(screen.getByRole('button', {name: 'Add ingredient'}));
    expect(onAddIngredient).toHaveBeenCalledTimes(1);
  });

  test('servings steppers report cook and eat changes', async () => {
    const onServingsChange = jest.fn();
    const onServingsToEatChange = jest.fn();
    await renderWithProviders(
      <MealFormPage
        {...baseProps}
        onServingsChange={onServingsChange}
        onServingsToEatChange={onServingsToEatChange}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Servings to cook · Creamy Tuscan Garlic Chicken',
      }),
    );
    expect(onServingsChange).toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Servings to eat · Creamy Tuscan Garlic Chicken',
      }),
    );
    expect(onServingsToEatChange).toHaveBeenCalled();
  });

  test('renders the save error alert when the host reports one', async () => {
    await renderWithProviders(
      <MealFormPage
        {...baseProps}
        error="That meal could not be saved."
      />,
    );
    expect(screen.getByText('That meal could not be saved.')).toBeInTheDocument();
  });
});

describe('MealFormPage servings fallbacks', () => {
  test('steppers fall back to the recipe servings without host overrides', async () => {
    const onServingsChange = jest.fn();
    const onServingsToEatChange = jest.fn();
    await renderWithProviders(
      <MealFormPage
        {...baseProps}
        servingsByRecipeId={{}}
        servingsToEatByRecipeId={undefined}
        onServingsChange={onServingsChange}
        onServingsToEatChange={onServingsToEatChange}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Servings to cook · Fudgy Brownies',
      }),
    );
    expect(onServingsChange).toHaveBeenCalledWith('fudgy-brownies', 13);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Servings to eat · Fudgy Brownies',
      }),
    );
    expect(onServingsToEatChange).toHaveBeenCalledWith('fudgy-brownies', 13);
  });
});
