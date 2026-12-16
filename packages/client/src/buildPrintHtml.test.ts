import {makeRecipeDetail, VERSION_ID} from './test/fixtures/recipe.js';
import {buildPrintBodyHtml, buildPrintHtml} from './buildPrintHtml.js';

describe('buildPrintHtml', () => {
  test('includes recipe title', () => {
    const html = buildPrintHtml(makeRecipeDetail({title: 'Tasty Pasta'}));
    expect(html).toContain('Tasty Pasta');
  });

  test('includes ingredient names', () => {
    expect(buildPrintHtml(makeRecipeDetail())).toContain('Flour');
  });

  test('includes instruction steps', () => {
    expect(buildPrintHtml(makeRecipeDetail())).toContain('Mix dry ingredients');
  });

  test('handles null prep and cook times', () => {
    expect(
      buildPrintHtml(makeRecipeDetail({prepTimeMin: null, cookTimeMin: null})),
    ).toContain('4 servings');
  });

  test('includes ingredient notes and description', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({
        description: 'Yummy',
        ingredients: [
          {
            id: 'i-1',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'ingredient',
            name: 'Sugar',
            quantity: 1,
            unit: 'cup',
            notes: 'fine',
            isOptional: false,
          },
        ],
      }),
    );
    expect(html).toContain('Yummy');
    expect(html).toContain('(fine)');
  });

  test('prints heading rows as section headings, not list items (#896)', () => {
    const detail = makeRecipeDetail();
    const html = buildPrintHtml(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'i-h',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'heading',
            name: 'For the sauce',
            quantity: null,
            unit: null,
            notes: null,
            isOptional: false,
          },
          ...detail.ingredients.map(ingredient => ({
            ...ingredient,
            sortOrder: ingredient.sortOrder + 1,
          })),
        ],
        instructions: [
          {
            id: 's-h',
            recipeVersionId: VERSION_ID,
            stepNumber: 1,
            kind: 'heading',
            title: null,
            body: 'Make the sauce',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
          ...detail.instructions.map(instruction => ({
            ...instruction,
            stepNumber: instruction.stepNumber + 1,
          })),
        ],
      }),
    );
    expect(html).toContain('<h3>For the sauce</h3>');
    expect(html).toContain('<h3>Make the sauce</h3>');
    expect(html).not.toContain('<li>Make the sauce</li>');
    expect(html).not.toContain('<li> For the sauce</li>');
  });

  test('closes the current list before a mid-list heading (#896)', () => {
    const detail = makeRecipeDetail();
    const html = buildPrintHtml(
      makeRecipeDetail({
        ingredients: [
          ...detail.ingredients,
          {
            id: 'i-h2',
            recipeVersionId: VERSION_ID,
            sortOrder: 99,
            kind: 'heading',
            name: 'For the topping',
            quantity: null,
            unit: null,
            notes: null,
            isOptional: false,
          },
        ],
        instructions: [
          ...detail.instructions,
          {
            id: 's-h2',
            recipeVersionId: VERSION_ID,
            stepNumber: 99,
            kind: 'heading',
            title: null,
            body: 'Finish',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
        ],
      }),
    );
    expect(html).toContain('</ul><h3>For the topping</h3>');
    expect(html).toContain('</ol><h3>Finish</h3>');
  });

  test('prints an empty heading for a heading row with no name or body (#896)', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'i-h3',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'heading',
            name: undefined as unknown as string,
            quantity: null,
            unit: null,
            notes: null,
            isOptional: false,
          },
        ],
        instructions: [],
      }),
    );
    expect(html).toContain('<h3></h3>');
  });

  test('omits description when null', () => {
    const html = buildPrintHtml(makeRecipeDetail({description: null}));
    expect(html).not.toContain('A test recipe');
  });

  test('includes only prep time when cook time is null', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({prepTimeMin: 10, cookTimeMin: null}),
    );
    expect(html).toContain('Prep: 10 min');
    expect(html).not.toContain('Cook:');
  });

  test('omits quantity prefix when ingredient quantity is null', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'i-1',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'ingredient',
            name: 'Salt',
            quantity: null,
            unit: 'tsp',
            notes: null,
            isOptional: false,
          },
        ],
      }),
    );
    expect(html).toContain('Salt</li>');
    expect(html).not.toContain('null');
  });

  test('escapes HTML in the title and description', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({
        title: 'Fish & "Chips" <Deluxe>',
        description: "It's <b>great</b> & tasty",
      }),
    );
    expect(html).toContain('Fish &amp; &quot;Chips&quot; &lt;Deluxe&gt;');
    expect(html).toContain('It&#39;s &lt;b&gt;great&lt;/b&gt; &amp; tasty');
    expect(html).not.toContain('<Deluxe>');
    expect(html).not.toContain('<b>great</b>');
  });

  test('escapes HTML in ingredient name, unit, and notes', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'i-1',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'ingredient',
            name: 'Salt & Pepper <mix>',
            quantity: 1,
            unit: 'tsp "heaped"',
            notes: 'a > b & c',
            isOptional: false,
          },
        ],
      }),
    );
    expect(html).toContain('Salt &amp; Pepper &lt;mix&gt;');
    expect(html).toContain('tsp &quot;heaped&quot;');
    expect(html).toContain('(a &gt; b &amp; c)');
    expect(html).not.toContain('<mix>');
  });

  test('escapes HTML in instruction bodies so markup cannot break out', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({
        instructions: [
          {
            id: 'ins-1',
            recipeVersionId: VERSION_ID,
            stepNumber: 1,
            kind: 'step',
            title: null,
            body: 'Cook < 5 minutes, then <script>alert(1)</script> & serve',
            estimatedDurationMin: null,
            ingredientReferences: [],
          },
        ],
      }),
    );
    expect(html).toContain('Cook &lt; 5 minutes');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });

  test('buildPrintBodyHtml is exactly the print document body (#1065)', () => {
    const recipe = makeRecipeDetail();
    const body = buildPrintBodyHtml(recipe);
    // No document wrapper or styles — the web print sheet supplies
    // its own scoped print styles; the markup must match the body
    // the Print button's iframe document prints.
    expect(body).not.toContain('<html>');
    expect(body).not.toContain('<style>');
    expect(buildPrintHtml(recipe)).toContain(`<body>${body}</body>`);
    expect(body).toContain('Test Recipe');
    expect(body).toContain('Flour');
    expect(body).toContain('Mix dry ingredients');
  });

  test('renders quantity without unit when unit is null', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'i-1',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'ingredient',
            name: 'Eggs',
            quantity: 3,
            unit: null,
            notes: null,
            isOptional: false,
          },
        ],
      }),
    );
    expect(html).toContain('3 Eggs');
  });
});

describe('buildPrintHtml component rows (#1063 tranche 2)', () => {
  test('prints the component snapshot line as plain text', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'row-1',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'recipe',
            name: 'Yogurt Ranch Dressing',
            quantity: 2,
            unit: null,
            notes: null,
            isOptional: false,
            componentRecipeId: 'dressing-1',
          },
        ],
        instructions: [],
      }),
    );
    expect(html).toContain('2 servings Yogurt Ranch Dressing');
  });

  test('prints component row notes in parentheses', () => {
    const html = buildPrintHtml(
      makeRecipeDetail({
        ingredients: [
          {
            id: 'row-1',
            recipeVersionId: VERSION_ID,
            sortOrder: 0,
            kind: 'recipe',
            name: 'Yogurt Ranch Dressing',
            quantity: 2,
            unit: null,
            notes: 'chilled',
            isOptional: false,
            componentRecipeId: 'dressing-1',
          },
        ],
        instructions: [],
      }),
    );
    expect(html).toContain('2 servings Yogurt Ranch Dressing (chilled)');
  });
});
