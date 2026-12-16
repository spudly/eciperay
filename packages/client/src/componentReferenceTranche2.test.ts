import type {Ingredient, Instruction} from '@eciperay/types';

import {buildPrintHtml} from './buildPrintHtml.js';
import {
  createComponentReferenceRow,
  filterComponentRecipeCandidates,
  toRecipeInputIngredients,
} from './recipeFormRows.js';
import {toRecipeDetailIngredients} from './recipeDetailViewModels.js';
import {formatComponentReferenceLine} from './recipeScaling.js';
import {makeRecipeDetail} from './test/fixtures/recipe.js';

const componentRow = (overrides: Partial<Ingredient> = {}): Ingredient => ({
  id: 'row-1',
  recipeVersionId: 'v1',
  sortOrder: 0,
  kind: 'recipe',
  name: 'Yogurt Ranch Dressing',
  quantity: 2,
  unit: null,
  notes: null,
  isOptional: false,
  componentRecipeId: 'dressing-1',
  ...overrides,
});

describe('formatComponentReferenceLine (#1063 tranche 2)', () => {
  test('renders the servings-anchored amount against the snapshot title', () => {
    expect(formatComponentReferenceLine(componentRow(), 1)).toBe(
      '2 servings Yogurt Ranch Dressing',
    );
  });

  test('scales the servings amount by the parent scale factor', () => {
    expect(formatComponentReferenceLine(componentRow(), 2)).toBe(
      '4 servings Yogurt Ranch Dressing',
    );
    expect(formatComponentReferenceLine(componentRow(), 0.5)).toBe(
      '1 serving Yogurt Ranch Dressing',
    );
  });

  test('a deleted component renders as unavailable from its snapshot name', () => {
    expect(
      formatComponentReferenceLine(componentRow({componentRecipeId: null}), 1),
    ).toBe('Yogurt Ranch Dressing (recipe unavailable)');
  });

  test('a null reference quantity reads as the component name alone', () => {
    expect(
      formatComponentReferenceLine(componentRow({quantity: null}), 1),
    ).toBe('Yogurt Ranch Dressing');
  });
});

describe('toRecipeDetailIngredients component rows (#1063 tranche 2)', () => {
  const instructions: Instruction[] = [];

  test('crosses with the component line, href, and no missing state', () => {
    const rows = toRecipeDetailIngredients(
      [componentRow()],
      instructions,
      1,
      new Set(['row-1']),
    );
    expect(rows[0]).toEqual({
      id: 'row-1',
      label: '2 servings Yogurt Ranch Dressing',
      kind: 'ingredient',
      isOptional: false,
      isMissing: false,
      componentRecipeId: 'dressing-1',
      componentHref: '/recipes/dressing-1',
    });
  });

  test('a deleted component crosses with no href', () => {
    const rows = toRecipeDetailIngredients(
      [componentRow({componentRecipeId: null})],
      instructions,
      1,
      new Set(),
    );
    expect(rows[0]?.label).toBe('Yogurt Ranch Dressing (recipe unavailable)');
    expect(rows[0]?.componentHref).toBeNull();
  });
});

describe('print rendering (#1063 tranche 2)', () => {
  test('prints the component snapshot line as plain text', () => {
    const detail = makeRecipeDetail({
      ingredients: [componentRow()],
      instructions: [],
    });
    const html = buildPrintHtml(detail);
    expect(html).toContain('2 servings Yogurt Ranch Dressing');
  });
});

describe('editor form model (#1063 tranche 2)', () => {
  test('createComponentReferenceRow builds the storage-shaped row', () => {
    const row = createComponentReferenceRow(
      {id: 'dressing-1', title: 'Yogurt Ranch Dressing', servings: 8},
      2,
      3,
    );
    expect(row).toMatchObject({
      kind: 'recipe',
      name: 'Yogurt Ranch Dressing',
      quantity: 2,
      unit: null,
      componentRecipeId: 'dressing-1',
      sortOrder: 3,
    });
    const [input] = toRecipeInputIngredients([row]);
    expect(input).toMatchObject({
      kind: 'recipe',
      componentRecipeId: 'dressing-1',
      quantity: 2,
      unit: null,
    });
    expect(input).not.toHaveProperty('key');
  });

  test('candidates exclude the recipe being edited and filter by title', () => {
    const candidates = [
      {id: 'self', title: 'Garden Salad', servings: 4},
      {id: 'dressing-1', title: 'Yogurt Ranch Dressing', servings: 8},
      {id: 'sauce-1', title: 'Tomato Sauce', servings: 6},
    ];
    expect(
      filterComponentRecipeCandidates(candidates, {
        excludeRecipeId: 'self',
        query: 'ranch',
      }).map(candidate => candidate.id),
    ).toEqual(['dressing-1']);
    expect(
      filterComponentRecipeCandidates(candidates, {excludeRecipeId: 'self'}),
    ).toHaveLength(2);
  });
});
