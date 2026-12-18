import {
  hasIngredientContent,
  hasInstructionContent,
  hasNoRecipeContent,
  hasRecipeContent,
} from './recipeContent.js';

describe('recipeContent (#1058)', () => {
  test('an empty recipe has no content', () => {
    const empty = {ingredients: [], instructions: []};
    expect(hasRecipeContent(empty)).toBe(false);
    expect(hasNoRecipeContent(empty)).toBe(true);
  });

  test('ingredients alone or instructions alone are content', () => {
    expect(
      hasRecipeContent({
        ingredients: [{name: 'pasta'}],
        instructions: [],
      }),
    ).toBe(true);
    expect(
      hasRecipeContent({
        ingredients: [],
        instructions: [{body: 'Boil water'}],
      }),
    ).toBe(true);
    expect(hasNoRecipeContent({ingredients: [{name: 'pasta'}]})).toBe(false);
  });

  test('heading rows and blank rows are not content', () => {
    expect(
      hasIngredientContent([{kind: 'heading', name: 'Sauce'}]),
    ).toBe(false);
    expect(hasIngredientContent([{name: '  '}])).toBe(false);
    expect(
      hasInstructionContent([{kind: 'heading', body: 'Sauce'}]),
    ).toBe(false);
    expect(hasInstructionContent([{body: ' '}])).toBe(false);
  });

  test('missing lists are not content', () => {
    expect(hasIngredientContent(null)).toBe(false);
    expect(hasIngredientContent(undefined)).toBe(false);
    expect(hasInstructionContent(null)).toBe(false);
    expect(hasRecipeContent({})).toBe(false);
  });
});

describe('recipe content nullish names (#1285 tranche 8)', () => {
  test('an ingredient row with a null or missing name is not content', () => {
    expect(hasIngredientContent([{kind: 'ingredient', name: null}])).toBe(false);
    expect(hasIngredientContent([{kind: 'ingredient'}])).toBe(false);
    expect(hasRecipeContent({ingredients: [{name: null}], instructions: []})).toBe(false);
    expect(hasInstructionContent([{kind: 'step', body: null}])).toBe(false);
    expect(hasInstructionContent([{kind: 'step'}])).toBe(false);
  });
});
