import {
  computeRecipeWarnings,
  computeUnreferencedIngredientWarnings,
  hasRecipeWarnings,
} from './recipeWarnings.js';
import {makeRecipeDetail} from './test/fixtures/recipe.js';

const recipeWith = (
  ingredients: {id: string; name: string}[],
  instructions: {body: string; ingredientReferences?: string[]}[],
) =>
  makeRecipeDetail({
    ingredients: ingredients.map((ingredient, index) => ({
      id: ingredient.id,
      recipeVersionId: 'version-uuid-1',
      sortOrder: index,
      kind: 'ingredient',
      name: ingredient.name,
      quantity: null,
      unit: null,
      notes: null,
      isOptional: false,
    })),
    instructions: instructions.map((instruction, index) => ({
      id: `ins-${index + 1}`,
      recipeVersionId: 'version-uuid-1',
      stepNumber: index + 1,
      kind: 'step',
      title: null,
      body: instruction.body,
      estimatedDurationMin: null,
      ingredientReferences: instruction.ingredientReferences ?? [],
    })),
  });

describe('computeUnreferencedIngredientWarnings — stored links only', () => {
  test('warns for a listed ingredient no instruction references, once the version has any references', () => {
    const warnings = computeUnreferencedIngredientWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Flour'},
          {id: 'i-2', name: 'Cocoa powder'},
        ],
        [
          {
            body: 'Whisk the flour into a dough.',
            ingredientReferences: ['i-1'],
          },
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'unmentioned-ingredient', ingredientName: 'Cocoa powder'},
    ]);
  });

  test('instructions omitting ingredientReferences entirely (pre-#643 payloads, web e2e fixtures) do not throw and never warn', () => {
    const recipe = recipeWith(
      [
        {id: 'i-1', name: 'Flour'},
        {id: 'i-2', name: 'Cocoa powder'},
      ],
      [{body: 'Whisk the flour into a dough.'}],
    );
    // recipeWith normalizes the field to []; strip it to mirror the
    // payloads the list actually renders (this threw TypeError:
    // reading 'filter' and blanked the recipe list — #752 e2e).
    for (const instruction of recipe.instructions) {
      (
        instruction as unknown as {ingredientReferences?: string[]}
      ).ingredientReferences = undefined;
    }
    expect(computeUnreferencedIngredientWarnings(recipe)).toEqual([]);
    expect(hasRecipeWarnings(recipe)).toBe(false);
  });

  test('a legacy version with zero references anywhere never warns', () => {
    const warnings = computeUnreferencedIngredientWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Flour'},
          {id: 'i-2', name: 'Cocoa powder'},
        ],
        [{body: 'Whisk the flour into a dough.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('a text mention without a stored link still warns (the link is the gap)', () => {
    const warnings = computeUnreferencedIngredientWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Flour'},
          {id: 'i-2', name: 'Cocoa powder'},
        ],
        [
          {
            body: 'Whisk the flour and cocoa powder into a dough.',
            ingredientReferences: ['i-1'],
          },
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'unmentioned-ingredient', ingredientName: 'Cocoa powder'},
    ]);
  });

  test('a stored link counts as a mention (collective reference)', () => {
    const warnings = computeUnreferencedIngredientWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Add the dry ingredients.', ingredientReferences: ['i-1']}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('references naming no listed ingredient do not activate warnings', () => {
    const warnings = computeUnreferencedIngredientWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Add flour.', ingredientReferences: ['i-dangling']}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('unnamed draft rows never warn', () => {
    const warnings = computeUnreferencedIngredientWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Flour'},
          {id: 'i-2', name: '  '},
        ],
        [{body: 'Preheat the oven.', ingredientReferences: ['i-1']}],
      ),
    );
    expect(warnings).toEqual([]);
  });
});

describe('computeRecipeWarnings — unmentioned ingredients', () => {
  test('kind (a) follows the stored-link rule through the combined computation', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Flour'},
          {id: 'i-2', name: 'Cocoa powder'},
        ],
        [
          {
            body: 'Whisk the flour into a dough.',
            ingredientReferences: ['i-1'],
          },
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'unmentioned-ingredient', ingredientName: 'Cocoa powder'},
    ]);
  });

  test('a link-less version draws no unmentioned warning even for ingredients its steps never name', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Flour'},
          {id: 'i-2', name: 'Saffron'},
        ],
        [{body: 'Whisk the flour into a dough.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });
});

describe('computeRecipeWarnings — missing ingredients', () => {
  test('warns for a step mentioning an ingredient not on the list', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Whisk the flour, then fold in the butter.'}],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'missing-ingredient', ingredientName: 'butter', stepNumber: 1},
    ]);
  });

  test('a listed variant covers the lexicon term', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Flour'},
          {id: 'i-2', name: 'Salted butter'},
        ],
        [{body: 'Whisk the flour, then fold in the butter.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('multi-word lexicon terms match and report the first step', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [
          {body: 'Whisk the flour.'},
          {body: 'Drizzle with olive oil and more olive oil.'},
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'missing-ingredient', ingredientName: 'olive oil', stepNumber: 2},
    ]);
  });

  test('generic prose words do not warn', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Mix the flour into a smooth dough and let the mixture rest.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('the same missing ingredient mentioned in a later step does not warn twice', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [
          {body: 'Whisk the flour, then fold in the butter.'},
          {body: 'Brush more butter over the top before baking.'},
          {body: 'Serve with yet more butter.'},
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'missing-ingredient', ingredientName: 'butter', stepNumber: 1},
    ]);
  });
});

describe('computeRecipeWarnings — multi-token phrase matching (#1067)', () => {
  test('Dan Dan Edamame Salad step 2: "sesame dressing" + "chili oil" does not warn sesame oil', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Soy sauce'},
          {id: 'i-2', name: 'Vinegar'},
          {id: 'i-3', name: 'Tahini'},
        ],
        [
          {
            body: 'Make the sesame dressing: combine the soy sauce, Chinkiang vinegar, chili oil, ground Sichuan peppercorns, and tahini in a bowl and whisk until combined. Add water as needed to thin.',
          },
        ],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('a genuine "sesame oil" phrase still warns when unlisted', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Add the sesame oil and toss to coat.'}],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'missing-ingredient', ingredientName: 'sesame oil', stepNumber: 1},
    ]);
  });

  test('"olive" and "oil" co-occurring in separate phrases does not warn olive oil', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Flour'},
          {id: 'i-2', name: 'Vegetable oil'},
        ],
        [
          {
            body: 'Scatter the olive slices over the top and drizzle with vegetable oil.',
          },
        ],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('"chili" and "powder" co-occurring in separate phrases does not warn chili powder', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Flour'},
          {id: 'i-2', name: 'Cocoa powder'},
        ],
        [{body: 'Add the chili flakes and stir in the cocoa powder.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('a genuine "chili powder" phrase still warns when unlisted', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Stir in the chili powder until fragrant.'}],
      ),
    );
    expect(warnings).toEqual([
      {
        kind: 'missing-ingredient',
        ingredientName: 'chili powder',
        stepNumber: 1,
      },
    ]);
  });

  test('multi-token phrases keep singularization handling ("sweet potatoes" matches "sweet potato")', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Fold in the sweet potatoes.'}],
      ),
    );
    expect(warnings).toEqual([
      {
        kind: 'missing-ingredient',
        ingredientName: 'sweet potato',
        stepNumber: 1,
      },
    ]);
  });

  test('a warned phrase suppresses its single-token ingredient in the same step ("chicken broth" does not also warn "chicken")', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Simmer the chicken broth until hot.'}],
      ),
    );
    expect(warnings).toEqual([
      {
        kind: 'missing-ingredient',
        ingredientName: 'chicken broth',
        stepNumber: 1,
      },
    ]);
  });

  test('a warned phrase suppresses a plural single-token ingredient in the same step ("sweet potatoes" does not also warn "potato")', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Fold in the sweet potatoes and mash well.'}],
      ),
    );
    expect(warnings).not.toContainEqual({
      kind: 'missing-ingredient',
      ingredientName: 'potato',
      stepNumber: 1,
    });
  });
});

describe('computeRecipeWarnings — verb uses of lexicon terms (#1038)', () => {
  test('"cream together" is a verb, not a cream mention (Mom\'s Chocolate Chip Cookies repro)', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Butter'},
          {id: 'i-2', name: 'Sugar'},
        ],
        [{body: 'Cream together the butter and sugar until light and fluffy.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('"cream the …" is a verb use', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Butter'},
          {id: 'i-2', name: 'Sugar'},
        ],
        [{body: 'Cream the butter and sugar until fluffy.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('"cream <ingredient>" with no article is a verb use', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Butter'},
          {id: 'i-2', name: 'Sugar'},
        ],
        [{body: 'Cream butter and sugar until light and fluffy.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('"flour the surface" and "flour your hands" are verb uses', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Butter'},
          {id: 'i-2', name: 'Egg'},
        ],
        [
          {body: 'Lightly flour the work surface, then butter the pan.'},
          {body: 'Flour your hands before shaping the dough.'},
        ],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('"butter the pan" is a verb use', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Butter the pan generously.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('coordinated verbs sharing an object are both verb uses', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Egg'}],
        [{body: 'Butter and flour the pan.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('"sugar the rim" and "bread the chicken" are verb uses', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Chicken'}],
        [
          {body: 'Sugar the rim of the glass.'},
          {body: 'Bread the chicken cutlets until golden.'},
        ],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('"oil the pan" and "salt the water" do not warn', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Oil the pan and salt the water.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('an imperative verb opening a step with an article-less object is a verb use', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Egg'}],
        [{body: 'Flour surface lightly before rolling out the dough.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('a noun subject opening a step still flags', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Butter in the pan melts quickly.'}],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'missing-ingredient', ingredientName: 'butter', stepNumber: 1},
    ]);
  });

  test('noun coordination ("add butter and flour") still flags both terms', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Egg'}],
        [{body: 'Add butter and flour to the bowl.'}],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'missing-ingredient', ingredientName: 'butter', stepNumber: 1},
      {kind: 'missing-ingredient', ingredientName: 'flour', stepNumber: 1},
    ]);
  });

  test('a genuine cream mention still flags when cream is not listed', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Fold in the cream until just combined.'}],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'missing-ingredient', ingredientName: 'cream', stepNumber: 1},
    ]);
  });

  test('a verb use in one step does not suppress a genuine mention in a later step', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Butter'},
          {id: 'i-2', name: 'Sugar'},
        ],
        [
          {body: 'Cream together the butter and sugar.'},
          {body: 'Drizzle the cream over the top.'},
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'missing-ingredient', ingredientName: 'cream', stepNumber: 2},
    ]);
  });
});

describe('computeRecipeWarnings — collective mentions (#768)', () => {
  test('warns for a step referring to a group collectively', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Cumin'},
          {id: 'i-2', name: 'Paprika'},
        ],
        [{body: 'Add the spices and stir.'}],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'collective-mention', term: 'spices', stepNumber: 1},
    ]);
  });

  test('warns once per term, at the first step using it', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Cheddar'}],
        [
          {body: 'Grate the cheddar.'},
          {body: 'Melt the cheeses in a pan.'},
          {body: 'Serve the cheeses warm.'},
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'collective-mention', term: 'cheeses', stepNumber: 2},
    ]);
  });

  test('a specific phrase suppresses the generic term in the same step', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [{id: 'i-1', name: 'Flour'}],
        [{body: 'Whisk the dry ingredients together.'}],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'collective-mention', term: 'dry ingredients', stepNumber: 1},
    ]);
  });

  test('stored links resolving the collective clear the warning (#1081)', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Cumin'},
          {id: 'i-2', name: 'Paprika'},
        ],
        [
          {
            body: 'Add the spices and stir.',
            ingredientReferences: ['i-1', 'i-2'],
          },
        ],
      ),
    );
    expect(warnings).toEqual([]);
  });

  test('a single unnamed link does not cover the collective (#1081)', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Cumin'},
          {id: 'i-2', name: 'Paprika'},
        ],
        [
          {
            body: 'Add the spices and stir.',
            ingredientReferences: ['i-1'],
          },
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'unmentioned-ingredient', ingredientName: 'Paprika'},
      {kind: 'collective-mention', term: 'spices', stepNumber: 1},
    ]);
  });

  test('links to ingredients the step names do not cover the collective (#1081)', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Cumin'},
          {id: 'i-2', name: 'Paprika'},
        ],
        [
          {
            body: 'Add the cumin and paprika — the spices — and stir.',
            ingredientReferences: ['i-1', 'i-2'],
          },
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'collective-mention', term: 'spices', stepNumber: 1},
    ]);
  });

  test('a covered first use does not suppress a later uncovered use (#1081)', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Cumin'},
          {id: 'i-2', name: 'Paprika'},
        ],
        [
          {
            body: 'Add the spices and stir.',
            ingredientReferences: ['i-1', 'i-2'],
          },
          {body: 'Season with the spices again.'},
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'collective-mention', term: 'spices', stepNumber: 2},
    ]);
  });

  test('a dangling stored link does not cover the collective (#1081)', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Cumin'},
          {id: 'i-2', name: 'Paprika'},
        ],
        [
          {
            body: 'Add the spices and stir.',
            ingredientReferences: ['i-dangling', 'i-1'],
          },
        ],
      ),
    );
    expect(warnings).toEqual([
      {kind: 'unmentioned-ingredient', ingredientName: 'Paprika'},
      {kind: 'collective-mention', term: 'spices', stepNumber: 1},
    ]);
  });

  test('a step omitting ingredientReferences entirely still warns (#1081)', () => {
    const recipe = recipeWith(
      [
        {id: 'i-1', name: 'Cumin'},
        {id: 'i-2', name: 'Paprika'},
      ],
      [{body: 'Add the spices and stir.'}],
    );
    // recipeWith normalizes the field to []; strip it to mirror
    // pre-#643 payloads, which stepLinksCoverCollective must tolerate.
    for (const instruction of recipe.instructions) {
      (
        instruction as unknown as {ingredientReferences?: string[]}
      ).ingredientReferences = undefined;
    }
    expect(computeRecipeWarnings(recipe)).toEqual([
      {kind: 'collective-mention', term: 'spices', stepNumber: 1},
    ]);
  });

  test('individually named ingredients do not warn', () => {
    const warnings = computeRecipeWarnings(
      recipeWith(
        [
          {id: 'i-1', name: 'Cumin'},
          {id: 'i-2', name: 'Cheddar cheese'},
        ],
        [{body: 'Add the cumin, then fold in the cheddar cheese.'}],
      ),
    );
    expect(warnings).toEqual([]);
  });
});

describe('hasRecipeWarnings', () => {
  test('mirrors computeRecipeWarnings emptiness', () => {
    expect(
      hasRecipeWarnings(
        recipeWith([{id: 'i-1', name: 'Flour'}], [{body: 'Add flour.'}]),
      ),
    ).toBe(false);
    expect(
      hasRecipeWarnings(
        recipeWith(
          [
            {id: 'i-1', name: 'Flour'},
            {id: 'i-2', name: 'Cocoa powder'},
          ],
          [{body: 'Preheat.', ingredientReferences: ['i-1']}],
        ),
      ),
    ).toBe(true);
  });
});
