import {load} from 'cheerio';

import {parseSchemaOrg} from './parseSchemaOrg.js';
import {recipeImportToInput} from './recipeImportToInput.js';

const makeHtml = (json: string) =>
  `<html><head><script type="application/ld+json">${json}</script></head></html>`;

const RECIPE_JSON = JSON.stringify({
  '@type': 'Recipe',
  'name': 'Pasta',
  'recipeYield': '4',
  'recipeIngredient': ['200g pasta'],
  'recipeInstructions': [{text: 'Boil water'}],
});

describe('parseSchemaOrg', () => {
  test('returns a RecipeImport when HTML contains a valid Recipe JSON-LD', () => {
    const $ = load(makeHtml(RECIPE_JSON));
    const result = parseSchemaOrg($);
    expect(result).not.toBeNull();
    expect(result?.title).toBe('Pasta');
    expect(result?.servings).toBe(4);
    expect(result?.ingredients).toHaveLength(1);
  });

  test('does not carry over the source site photograph (#609 tranche 2)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Pasta',
        'image': ['https://recipe.example.com/copyrighted-photo.jpg'],
        'recipeYield': '4',
        'recipeIngredient': ['200g pasta'],
        'recipeInstructions': [{text: 'Boil water'}],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result).not.toBeNull();
    expect(JSON.stringify(result)).not.toContain('copyrighted-photo');
    // The input built from the parse leaves imageUrl null: the saved
    // recipe gets no source photo (the user can add their own later).
    if (!result) {
      throw new Error('expected a parse result');
    }
    expect(recipeImportToInput(result).imageUrl).toBeNull();
  });

  test('captures the schema.org author name (#900)', () => {
    const withAuthor = (author: unknown) =>
      parseSchemaOrg(
        load(
          makeHtml(
            JSON.stringify({
              '@type': 'Recipe',
              'name': 'Pasta',
              author,
              'recipeYield': '4',
              'recipeIngredient': ['200g pasta'],
              'recipeInstructions': [{text: 'Boil water'}],
            }),
          ),
        ),
      );
    // Person object
    expect(
      withAuthor({'@type': 'Person', 'name': 'Julia'})?.sourceAuthor,
    ).toBe('Julia');
    // Organization object
    expect(
      withAuthor({'@type': 'Organization', 'name': 'Test Kitchen'})
        ?.sourceAuthor,
    ).toBe('Test Kitchen');
    // Array of authors: the first usable name wins
    expect(
      withAuthor([{'@type': 'Person'}, {'name': '  Julia  Alba '}])
        ?.sourceAuthor,
    ).toBe('Julia Alba');
    // Plain string
    expect(withAuthor('Julia')?.sourceAuthor).toBe('Julia');
    // No author stated
    expect(withAuthor(undefined)?.sourceAuthor).toBeNull();
    expect(withAuthor({'@type': 'Person'})?.sourceAuthor).toBeNull();
    expect(withAuthor('   ')?.sourceAuthor).toBeNull();
  });

  test('returns null when no JSON-LD script tags are present', () => {
    const $ = load('<html><head></head></html>');
    expect(parseSchemaOrg($)).toBeNull();
  });

  test('returns null when JSON-LD exists but is not a Recipe type', () => {
    const $ = load(
      makeHtml(JSON.stringify({'@type': 'Organization', 'name': 'Acme'})),
    );
    expect(parseSchemaOrg($)).toBeNull();
  });

  test('handles the @graph wrapper', () => {
    const graphJson = JSON.stringify({'@graph': [JSON.parse(RECIPE_JSON)]});
    const $ = load(makeHtml(graphJson));
    const result = parseSchemaOrg($);
    expect(result).not.toBeNull();
    expect(result?.title).toBe('Pasta');
  });

  test('returns null (does not throw) when JSON-LD is malformed', () => {
    const $ = load(makeHtml('{ invalid json '));
    expect(parseSchemaOrg($)).toBeNull();
  });

  test('parses prepTime with only minutes (no hours)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Quick Pasta',
        'recipeYield': '2',
        'prepTime': 'PT30M',
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.prepTimeMin).toBe(30);
  });

  test('stores totalTime from a totalTime-only source (#899)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'One Pot Dinner',
        'recipeYield': '4',
        'totalTime': 'PT1H15M',
        'recipeIngredient': ['200g pasta'],
        'recipeInstructions': [{text: 'Cook everything'}],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.prepTimeMin).toBeNull();
    expect(result?.cookTimeMin).toBeNull();
    expect(result?.totalTimeMin).toBe(75);
    // The stored total survives conversion to the saved recipe input.
    if (!result) {
      throw new Error('expected a parse result');
    }
    expect(recipeImportToInput(result).totalTimeMin).toBe(75);
  });

  test('parses cookTime with hours and minutes', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Slow Roast',
        'recipeYield': '4',
        'cookTime': 'PT1H30M',
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.cookTimeMin).toBe(90);
  });

  test('returns null duration for an invalid ISO string', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Test',
        'recipeYield': '2',
        'prepTime': 'not-iso',
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.prepTimeMin).toBeNull();
  });

  test('parses cookTime with only hours (no minutes)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Slow Cook',
        'recipeYield': '4',
        'cookTime': 'PT2H',
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.cookTimeMin).toBe(120);
  });

  test('uses fallback title when name is missing', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'recipeYield': '2',
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.title).toBe('Imported Recipe');
  });

  test('parses string instructions (not objects)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Simple',
        'recipeYield': '1',
        'recipeIngredient': ['1 egg'],
        'recipeInstructions': ['Crack the egg', 'Cook it'],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.instructions[0]?.body).toBe('Crack the egg');
  });

  test('parses recipe with description', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Fancy Pasta',
        'description': 'A wonderful pasta dish',
        'recipeYield': '4',
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.description).toBe('A wonderful pasta dish');
  });

  test.each([
    ['24 cookies', 24, '24 cookies'],
    ['1 loaf', 1, '1 loaf'],
    ['6-8 servings', 6, '6-8 servings'],
    ['6 to 8 servings', 6, '6 to 8 servings'],
    ['Makes 12 muffins', 12, 'Makes 12 muffins'],
    ['Serves 8', 8, 'Serves 8'],
    ['Yield: 2 dozen cookies', 2, 'Yield: 2 dozen cookies'],
  ])(
    'extracts the count and preserves the text for recipeYield %j (#897)',
    (recipeYield, servings, yieldText) => {
      const html = makeHtml(
        JSON.stringify({
          '@type': 'Recipe',
          'name': 'Yield Test',
          recipeYield,
          'recipeIngredient': [],
          'recipeInstructions': [],
        }),
      );
      const result = parseSchemaOrg(load(html));
      expect(result?.servings).toBe(servings);
      expect(result?.yieldText).toBe(yieldText);
    },
  );

  test('uses a numeric recipeYield with no yield text (#897)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Numeric Yield',
        'recipeYield': 8,
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.servings).toBe(8);
    expect(result?.yieldText).toBeNull();
  });

  test('uses the first entry of an array recipeYield (#897)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Array Yield',
        'recipeYield': ['24 cookies', '24'],
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.servings).toBe(24);
    expect(result?.yieldText).toBe('24 cookies');
  });

  test('keeps yieldText null for a bare numeric string yield (#897)', () => {
    const result = parseSchemaOrg(load(makeHtml(RECIPE_JSON)));
    expect(result?.servings).toBe(4);
    expect(result?.yieldText).toBeNull();
  });

  test('preserves a yield text with no number while servings fall back (#897)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Dozen',
        'recipeYield': 'a dozen',
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.servings).toBe(4);
    expect(result?.yieldText).toBe('a dozen');
  });

  test('falls back to 4 servings when recipeYield is not a number', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Test',
        'recipeYield': 'a dozen',
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.servings).toBe(4);
    expect(result?.yieldText).toBe('a dozen');
  });

  test('defaults to empty arrays when ingredients and instructions are missing', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Bare Recipe',
        'recipeYield': '2',
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toHaveLength(0);
    expect(result?.instructions).toHaveLength(0);
  });

  test('uses 4 as default when recipeYield is absent', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'No Yield',
        'recipeIngredient': [],
        'recipeInstructions': [],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.servings).toBe(4);
    expect(result?.yieldText).toBeNull();
  });

  test('returns null when script element has empty content', () => {
    const emptyScript =
      '<html><head><script type="application/ld+json"></script></head></html>';
    const $ = load(emptyScript);
    expect(parseSchemaOrg($)).toBeNull();
  });

  test('drops instruction objects with no text instead of saving an empty step', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Recipe',
        'recipeYield': '2',
        'recipeIngredient': [],
        'recipeInstructions': [{'@type': 'HowToStep'}],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.instructions).toHaveLength(0);
  });

  test('preserves HowToSection instructions (NYT Cooking shape) as heading rows (#896)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Roast Chicken and Peach Salad With Feta',
        'recipeYield': '4',
        'recipeIngredient': ['1 whole chicken'],
        'recipeInstructions': [
          {
            '@type': 'HowToSection',
            'name': 'Make the chicken',
            'itemListElement': [
              {'@type': 'HowToStep', 'text': 'Heat the oven to 425 degrees.'},
              {'@type': 'HowToStep', 'text': 'Roast until golden.'},
            ],
          },
          {
            '@type': 'HowToSection',
            'name': 'Make the salad',
            'itemListElement': [
              {'@type': 'HowToStep', 'text': 'Toss the peaches with the greens.'},
            ],
          },
        ],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.instructions).toEqual([
      {stepNumber: 1, kind: 'heading', body: 'Make the chicken'},
      {stepNumber: 2, body: 'Heat the oven to 425 degrees.'},
      {stepNumber: 3, body: 'Roast until golden.'},
      {stepNumber: 4, kind: 'heading', body: 'Make the salad'},
      {stepNumber: 5, body: 'Toss the peaches with the greens.'},
    ]);
  });

  test('keeps a named step name as its title when text is also present (#896)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Named Steps',
        'recipeYield': '4',
        'recipeIngredient': [],
        'recipeInstructions': [
          {
            '@type': 'HowToStep',
            'name': 'Brown the meat',
            'text': 'Sear the beef on all sides.',
          },
          {'@type': 'HowToStep', 'name': 'Name only step'},
          {'@type': 'HowToStep', 'text': 'Plain step.'},
        ],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.instructions).toEqual([
      {stepNumber: 1, title: 'Brown the meat', body: 'Sear the beef on all sides.'},
      // Name-only keeps the #882 fallback: body = name, no title.
      {stepNumber: 2, body: 'Name only step'},
      {stepNumber: 3, body: 'Plain step.'},
    ]);
  });

  test('flattens unnamed sections and emits nested sections as sibling headings (#896)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Nested',
        'recipeYield': '4',
        'recipeIngredient': [],
        'recipeInstructions': [
          {
            '@type': 'HowToSection',
            'itemListElement': [{'@type': 'HowToStep', 'text': 'Unnamed step.'}],
          },
          {
            '@type': 'HowToSection',
            'name': 'Outer',
            'itemListElement': [
              {'@type': 'HowToStep', 'text': 'Outer step.'},
              {
                '@type': 'HowToSection',
                'name': 'Inner',
                'itemListElement': [
                  {'@type': 'HowToStep', 'text': 'Inner step.'},
                ],
              },
            ],
          },
        ],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.instructions).toEqual([
      {stepNumber: 1, body: 'Unnamed step.'},
      {stepNumber: 2, kind: 'heading', body: 'Outer'},
      {stepNumber: 3, body: 'Outer step.'},
      {stepNumber: 4, kind: 'heading', body: 'Inner'},
      {stepNumber: 5, body: 'Inner step.'},
    ]);
  });

  test('round-trips the JSON-LD shape buildRecipeJsonLd emits for sectioned recipes (#896)', () => {
    // This is the exact shape the client's buildRecipeJsonLd produces
    // for a sectioned recipe (see recipeSeo.test.ts): bare steps before
    // the first heading, HowToSections after it, step names as `name`,
    // positions counting step rows only. Parsing it must reproduce the
    // same heading/title/order structure.
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Sectioned',
        'recipeYield': '4',
        'recipeIngredient': ['2 Tomatoes'],
        'recipeInstructions': [
          {
            '@type': 'HowToStep',
            'text': 'Chop the onions.',
            'position': 1,
            'name': 'Prep',
          },
          {
            '@type': 'HowToSection',
            'name': 'Make the sauce',
            'itemListElement': [
              {
                '@type': 'HowToStep',
                'text': 'Simmer for 20 minutes.',
                'position': 2,
              },
            ],
          },
        ],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.instructions).toEqual([
      {stepNumber: 1, title: 'Prep', body: 'Chop the onions.'},
      {stepNumber: 2, kind: 'heading', body: 'Make the sauce'},
      {stepNumber: 3, body: 'Simmer for 20 minutes.'},
    ]);
  });

  test('splits amount and unit out of JSON-LD ingredient strings', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Cucumber Crunch Salad',
        'recipeYield': '4',
        'recipeIngredient': [
          '1/4 cup dill, fresh chopped',
          '200g pasta',
          '1 1/2 tbsp honey',
          'Salt and pepper to taste',
        ],
        'recipeInstructions': [],
      }),
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toEqual([
      {
        sortOrder: 0,
        name: 'dill',
        quantity: 0.25,
        unit: 'cup',
        notes: 'fresh chopped',
        isOptional: false,
      },
      {
        sortOrder: 1,
        name: 'pasta',
        quantity: 200,
        unit: 'g',
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 2,
        name: 'honey',
        quantity: 1.5,
        unit: 'tbsp',
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 3,
        name: 'Salt and pepper to taste',
        quantity: null,
        unit: null,
        notes: null,
        isOptional: false,
      },
    ]);
  });
});

const WPRM_HTML = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Cucumber Crunch Salad","recipeYield":"4",
"recipeIngredient":["1 medium avocado, pitted and peeled","2 tbsp lemon juice, fresh","1/4 cup dill, fresh chopped","Hey Old Sport Overachiever to taste","1-2 tbsp honey","1/2 red onion, sliced"],
"recipeInstructions":[{"text":"Toss everything"}]}
</script></head><body>
<div class="wprm-recipe-container">
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-unit">medium</span> <span class="wprm-recipe-ingredient-name">avocado, pitted and peeled</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">2</span> <span class="wprm-recipe-ingredient-unit">tbsp</span> <span class="wprm-recipe-ingredient-name">lemon juice, fresh</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1/4</span> <span class="wprm-recipe-ingredient-unit">cup</span> <span class="wprm-recipe-ingredient-name">dill, fresh chopped</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-name">Hey Old Sport Overachiever to taste</span> <span class="wprm-recipe-ingredient-notes">(can substitute salt)</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1-2</span> <span class="wprm-recipe-ingredient-unit">tbsp</span> <span class="wprm-recipe-ingredient-name">honey</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1/2</span> <span class="wprm-recipe-ingredient-name">red onion, sliced</span></li>
</ul>
</div>
</body></html>`;

describe('parseSchemaOrg with WP Recipe Maker markup', () => {
  test('uses the WPRM amount/unit/name/notes spans when present', () => {
    const $ = load(WPRM_HTML);
    const result = parseSchemaOrg($);
    expect(result?.title).toBe('Cucumber Crunch Salad');
    expect(result?.ingredients).toEqual([
      {
        // The WPRM path applies the same qualifier split as the
        // JSON-LD path (#498): the qualifier moves into notes.
        sortOrder: 0,
        name: 'avocado',
        quantity: 1,
        unit: 'medium',
        notes: 'pitted and peeled',
        isOptional: false,
      },
      {
        sortOrder: 1,
        name: 'lemon juice, fresh',
        quantity: 2,
        unit: 'tbsp',
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 2,
        name: 'dill',
        quantity: 0.25,
        unit: 'cup',
        notes: 'fresh chopped',
        isOptional: false,
      },
      {
        sortOrder: 3,
        name: 'Hey Old Sport Overachiever to taste',
        quantity: null,
        unit: null,
        notes: 'can substitute salt',
        isOptional: false,
      },
      {
        sortOrder: 4,
        name: 'honey',
        quantity: 1,
        unit: 'tbsp',
        notes: '1-2',
        isOptional: false,
      },
      {
        sortOrder: 5,
        name: 'red onion',
        quantity: 0.5,
        unit: null,
        notes: 'sliced',
        isOptional: false,
      },
    ]);
  });

  test('matches a heading-less card whose name keeps a qualifier behind range notes', () => {
    // "1-2 tbsp honey, divided": parseIngredientText keeps the qualifier
    // in the expected name because the range occupies notes, while a
    // null-notes split of the rendered name drops it — the identity
    // comparison must normalize both sides the same way, or this card
    // is rejected and its WPRM-only "for glaze" note is lost.
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Glazed Thing","recipeYield":"4",
"recipeIngredient":["1-2 tbsp honey, divided"],
"recipeInstructions":[{"text":"Glaze it"}]}
</script></head><body>
<div class="wprm-recipe-container">
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1-2</span> <span class="wprm-recipe-ingredient-unit">tbsp</span> <span class="wprm-recipe-ingredient-name">honey, divided</span> <span class="wprm-recipe-ingredient-notes">(for glaze)</span></li>
</ul>
</div>
</body></html>`;
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toEqual([
      {
        sortOrder: 0,
        name: 'honey, divided',
        quantity: 1,
        unit: 'tbsp',
        notes: '1-2; for glaze',
        isOptional: false,
      },
    ]);
  });

  test('ignores ingredients from a second WPRM card on the page', () => {
    const html = WPRM_HTML.replace(
      '</body>',
      '<div class="wprm-recipe-container"><ul><li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">flour, for the second recipe</span></li></ul></div></body>',
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toHaveLength(6);
    expect(result?.ingredients[3]?.notes).toBe('can substitute salt');
  });

  test('skips a different WPRM card placed first with the same ingredient count', () => {
    const foreignCard = `<div class="wprm-recipe-container"><ul>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">flour</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">sugar</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">cocoa</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">butter</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">eggs</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">milk</span></li>
</ul></div>`;
    const html = WPRM_HTML.replace(
      '<div class="wprm-recipe-container">',
      `${foreignCard}\n<div class="wprm-recipe-container">`,
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toHaveLength(6);
    expect(result?.ingredients[0]?.name).toBe('avocado');
    expect(result?.ingredients[3]?.notes).toBe('can substitute salt');
  });

  test('falls back to the JSON-LD strings when the only WPRM card is a different recipe', () => {
    const html = WPRM_HTML.replace('>avocado, pitted and peeled<', '>flour<')
      .replace('>lemon juice, fresh<', '>sugar<')
      .replace('>dill, fresh chopped<', '>cocoa<')
      .replace('>Hey Old Sport Overachiever to taste<', '>butter<')
      .replace('>honey<', '>eggs<')
      .replace('>red onion, sliced<', '>milk<');
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toHaveLength(6);
    expect(result?.ingredients[0]).toEqual({
      sortOrder: 0,
      name: 'avocado',
      quantity: 1,
      unit: 'medium',
      notes: 'pitted and peeled',
      isOptional: false,
    });
    // The WPRM-only notes span must not leak in from the other recipe's card.
    expect(result?.ingredients[3]?.notes).toBeNull();
  });

  test('does not select a WPRM card whose names only prefix-match', () => {
    // Every name on this foreign card extends an expected name by a suffix,
    // so prefix matching would count all six as identity evidence.
    const foreignCard = `<div class="wprm-recipe-container"><ul>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">avocado, pitted and peeled, extra</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">lemon juice, freshly squeezed</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">dill, fresh chopped, extra</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">Hey Old Sport Overachiever to taste, extra</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">honey, extra</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">9</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">red onion, sliced, extra</span></li>
</ul></div>`;
    const html = WPRM_HTML.replace(
      '<div class="wprm-recipe-container">',
      `${foreignCard}\n<div class="wprm-recipe-container">`,
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toHaveLength(6);
    expect(result?.ingredients[0]?.name).toBe('avocado');
    expect(result?.ingredients[0]?.quantity).toBe(1);
  });

  test('matches a WPRM card whose name and ingredients are non-Latin', () => {
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Салат Цезарь","recipeYield":"4",
"recipeIngredient":["200 молоко","2 яйца"],
"recipeInstructions":[{"text":"Смешать"}]}
</script></head><body>
<div class="wprm-recipe-container"><h2 class="wprm-recipe-name">Салат Цезарь</h2>
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">200</span> <span class="wprm-recipe-ingredient-unit">мл</span> <span class="wprm-recipe-ingredient-name">молоко</span></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">2</span> <span class="wprm-recipe-ingredient-unit">шт</span> <span class="wprm-recipe-ingredient-name">яйца</span></li>
</ul>
</div>
</body></html>`;
    const $ = load(html);
    const result = parseSchemaOrg($);
    // The WPRM spans are used (units survive); the JSON-LD fallback would
    // have produced unit: null for both ingredients.
    expect(result?.ingredients).toEqual([
      {
        sortOrder: 0,
        name: 'молоко',
        quantity: 200,
        unit: 'мл',
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 1,
        name: 'яйца',
        quantity: 2,
        unit: 'шт',
        notes: null,
        isOptional: false,
      },
    ]);
  });

  test('matches a WPRM card by its rendered recipe name heading', () => {
    const card = (heading: string, names: string[]) =>
      `<div class="wprm-recipe-container"><h2 class="wprm-recipe-name">${heading}</h2><ul>${names
        .map(
          name =>
            `<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">3</span> <span class="wprm-recipe-ingredient-unit">cups</span> <span class="wprm-recipe-ingredient-name">${name}</span></li>`,
        )
        .join('')}</ul></div>`;
    const html = WPRM_HTML.replace(
      /<div class="wprm-recipe-container">[\s\S]*<\/body>/,
      `${card('Some Other Dish', ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'])}${card(
        'Cucumber Crunch Salad',
        ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'],
      )}</body>`,
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients.map(ingredient => ingredient.name)).toEqual([
      'b1',
      'b2',
      'b3',
      'b4',
      'b5',
      'b6',
    ]);
  });

  test('uses WPRM spans without a container element', () => {
    const html = WPRM_HTML.replace(
      '<div class="wprm-recipe-container">',
      '',
    ).replace('</ul>\n</div>', '</ul>');
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toHaveLength(6);
    expect(result?.ingredients[3]?.notes).toBe('can substitute salt');
  });

  test('uses the WPRM card when the JSON-LD recipe lists no ingredients', () => {
    const html = WPRM_HTML.replace(/"recipeIngredient":\[[^\]]*\],/, '');
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toHaveLength(6);
    expect(result?.ingredients[0]?.name).toBe('avocado');
  });

  test('falls back to the JSON-LD strings when the WPRM list is incomplete', () => {
    const html = WPRM_HTML.replace(
      '<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1/2</span> <span class="wprm-recipe-ingredient-name">red onion, sliced</span></li>\n',
      '',
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toHaveLength(6);
    expect(result?.ingredients[3]?.notes).toBeNull();
    expect(result?.ingredients[5]).toEqual({
      sortOrder: 5,
      name: 'red onion',
      quantity: 0.5,
      unit: null,
      notes: 'sliced',
      isOptional: false,
    });
  });

  test('combines a range amount with the WPRM notes instead of dropping it', () => {
    const html = WPRM_HTML.replace(
      '<span class="wprm-recipe-ingredient-name">honey</span>',
      '<span class="wprm-recipe-ingredient-name">honey</span> <span class="wprm-recipe-ingredient-notes">(chopped)</span>',
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients[4]?.quantity).toBe(1);
    expect(result?.ingredients[4]?.notes).toBe('1-2; chopped');
  });

  test('preserves an unparseable WPRM amount as notes', () => {
    const html = WPRM_HTML.replace(
      '<span class="wprm-recipe-ingredient-amount">2</span>',
      '<span class="wprm-recipe-ingredient-amount">a few</span>',
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients[1]?.quantity).toBeNull();
    expect(result?.ingredients[1]?.notes).toBe('a few');
  });

  test('emits heading rows for WPRM ingredient groups in DOM order (#896)', () => {
    const grouped = WPRM_HTML.replace(
      '<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1-2</span>',
      '<li class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-ingredient-group-name">For the dressing</h4></li>\n<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1-2</span>',
    ).replace(
      '<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1/2</span>',
      '<li class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-ingredient-group-name">To finish</h4></li>\n<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1/2</span>',
    );
    const result = parseSchemaOrg(load(grouped));
    // Card matching still passes: the count check counts ingredient
    // rows only, so the two group headings do not disturb it.
    expect(
      result?.ingredients.map(ingredient => [
        ingredient.kind ?? 'ingredient',
        ingredient.name,
      ]),
    ).toEqual([
      ['ingredient', 'avocado'],
      ['ingredient', 'lemon juice, fresh'],
      ['ingredient', 'dill'],
      ['ingredient', 'Hey Old Sport Overachiever to taste'],
      ['heading', 'For the dressing'],
      ['ingredient', 'honey'],
      ['heading', 'To finish'],
      ['ingredient', 'red onion'],
    ]);
    const heading = result?.ingredients[4];
    expect(heading).toMatchObject({
      kind: 'heading',
      quantity: null,
      unit: null,
      notes: null,
      isOptional: false,
    });
    // sortOrder stays positional across heading rows.
    expect(result?.ingredients.map(i => i.sortOrder)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7,
    ]);
  });

  test('emits heading rows for WPRM instruction groups (#896)', () => {
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Grouped Steps","recipeYield":"4",
"recipeIngredient":["1 cup flour"],
"recipeInstructions":[{"text":"JSON-LD fallback step"}]}
</script></head><body>
<div class="wprm-recipe-container">
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-unit">cup</span> <span class="wprm-recipe-ingredient-name">flour</span></li>
</ul>
<ul class="wprm-recipe-instructions">
<li class="wprm-recipe-instruction-group"><h4 class="wprm-recipe-instruction-group-name">Make the dough</h4></li>
<li class="wprm-recipe-instruction"><span class="wprm-recipe-instruction-text">Mix the flour and water.</span></li>
<li class="wprm-recipe-instruction-group"><h4 class="wprm-recipe-instruction-group-name">Bake</h4></li>
<li class="wprm-recipe-instruction"><span class="wprm-recipe-instruction-text">Bake for 30 minutes.</span></li>
</ul>
</div>
</body></html>`;
    const result = parseSchemaOrg(load(html));
    expect(result?.instructions).toEqual([
      {stepNumber: 1, kind: 'heading', body: 'Make the dough'},
      {stepNumber: 2, body: 'Mix the flour and water.'},
      {stepNumber: 3, kind: 'heading', body: 'Bake'},
      {stepNumber: 4, body: 'Bake for 30 minutes.'},
    ]);
  });

  test('carries category and cuisine strings as source tag names (#898)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Pasta',
        'recipeCategory': 'Dinner',
        'recipeCuisine': 'Italian',
        'recipeIngredient': ['200g pasta'],
        'recipeInstructions': [{text: 'Boil water'}],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.sourceTagNames).toEqual(['Dinner', 'Italian']);
  });

  test('contributes every element of an array cuisine (#898)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Fusion bowl',
        'recipeCuisine': ['Japanese', 'Peruvian'],
        'recipeIngredient': ['rice'],
        'recipeInstructions': [{text: 'Mix'}],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.sourceTagNames).toEqual(['Japanese', 'Peruvian']);
  });

  test('splits a keywords string on commas and takes a keywords array as-is (#898)', () => {
    const fromString = parseSchemaOrg(
      load(
        makeHtml(
          JSON.stringify({
            '@type': 'Recipe',
            'name': 'Pasta',
            'keywords': 'weeknight, easy , pasta night',
            'recipeIngredient': ['200g pasta'],
            'recipeInstructions': [{text: 'Boil water'}],
          }),
        ),
      ),
    );
    expect(fromString?.sourceTagNames).toEqual([
      'weeknight',
      'easy',
      'pasta night',
    ]);
    const fromArray = parseSchemaOrg(
      load(
        makeHtml(
          JSON.stringify({
            '@type': 'Recipe',
            'name': 'Pasta',
            'keywords': ['weeknight, easy', 'pasta night'],
            'recipeIngredient': ['200g pasta'],
            'recipeInstructions': [{text: 'Boil water'}],
          }),
        ),
      ),
    );
    expect(fromArray?.sourceTagNames).toEqual([
      'weeknight, easy',
      'pasta night',
    ]);
  });

  test('dedupes source tag names case-insensitively and drops empties (#898)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Pasta',
        'recipeCategory': 'Dinner',
        'recipeCuisine': 'dinner',
        'keywords': ' , DINNER, Quick, ',
        'recipeIngredient': ['200g pasta'],
        'recipeInstructions': [{text: 'Boil water'}],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.sourceTagNames).toEqual(['Dinner', 'Quick']);
  });

  test('caps source tag names at 10 with category and cuisine surviving (#898)', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Pasta',
        'recipeCategory': 'Dinner',
        'recipeCuisine': 'Italian',
        'keywords': Array.from({length: 15}, (_, i) => `keyword-${i + 1}`),
        'recipeIngredient': ['200g pasta'],
        'recipeInstructions': [{text: 'Boil water'}],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result?.sourceTagNames).toHaveLength(10);
    expect(result?.sourceTagNames?.slice(0, 2)).toEqual([
      'Dinner',
      'Italian',
    ]);
  });

  test('yields empty source tag names when the source declares none (#898)', () => {
    const $ = load(makeHtml(RECIPE_JSON));
    const result = parseSchemaOrg($);
    expect(result?.sourceTagNames).toEqual([]);
  });

  test('falls back to the JSON-LD strings when a WPRM item has no name', () => {
    const html = WPRM_HTML.replace(
      '<span class="wprm-recipe-ingredient-name">honey</span>',
      '',
    );
    const $ = load(html);
    const result = parseSchemaOrg($);
    expect(result?.ingredients).toHaveLength(6);
    expect(result?.ingredients[4]).toEqual({
      sortOrder: 4,
      name: 'honey',
      quantity: 1,
      unit: 'tbsp',
      notes: '1-2',
      isOptional: false,
    });
  });
});

describe('parseSchemaOrg yield and WPRM group edges (#1285)', () => {
  const yieldResult = (recipeYield: unknown) =>
    parseSchemaOrg(
      load(
        makeHtml(
          JSON.stringify({
            '@type': 'Recipe',
            'name': 'Yield Edge',
            recipeYield,
            'recipeIngredient': [],
            'recipeInstructions': [],
          }),
        ),
      ),
    );

  test('parses a fractional yield count from yield text', () => {
    const result = yieldResult('Makes 1/2 batch');
    expect(result?.servings).toBe(1);
    expect(result?.yieldText).toBe('Makes 1/2 batch');
  });

  test('falls back to default servings for a zero-denominator fraction', () => {
    const result = yieldResult('Makes 1/0 batch');
    expect(result?.servings).toBe(4);
    expect(result?.yieldText).toBe('Makes 1/0 batch');
  });

  test('falls back to default servings for a non-positive numeric yield', () => {
    const result = yieldResult(-2);
    expect(result?.servings).toBe(4);
    expect(result?.yieldText).toBeNull();
  });

  test('falls back to default servings for an empty-string yield', () => {
    const result = yieldResult('   ');
    expect(result?.servings).toBe(4);
    expect(result?.yieldText).toBeNull();
  });

  test('skips a WPRM ingredient group that wraps its rows instead of emitting a heading', () => {
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Wrapped Group","recipeYield":"4",
"recipeIngredient":["1 cup flour","1 cup sugar"],
"recipeInstructions":[{"text":"Mix everything."}]}
</script></head><body>
<div class="wprm-recipe-container">
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient-group"><ul>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-unit">cup</span> <span class="wprm-recipe-ingredient-name">flour</span></li>
</ul></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-unit">cup</span> <span class="wprm-recipe-ingredient-name">sugar</span></li>
</ul>
</div>
</body></html>`;
    const result = parseSchemaOrg(load(html));
    expect(
      result?.ingredients.map(ingredient => [
        ingredient.kind ?? 'ingredient',
        ingredient.name,
      ]),
    ).toEqual([
      ['ingredient', 'flour'],
      ['ingredient', 'sugar'],
    ]);
  });

  test('skips a WPRM instruction group that wraps its rows', () => {
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Wrapped Steps","recipeYield":"4",
"recipeIngredient":["1 cup flour"],
"recipeInstructions":[{"text":"JSON-LD fallback step"}]}
</script></head><body>
<div class="wprm-recipe-container">
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-unit">cup</span> <span class="wprm-recipe-ingredient-name">flour</span></li>
</ul>
<ul class="wprm-recipe-instructions">
<li class="wprm-recipe-instruction-group"><ul>
<li class="wprm-recipe-instruction"><span class="wprm-recipe-instruction-text">Mix the flour and water.</span></li>
</ul></li>
<li class="wprm-recipe-instruction"><span class="wprm-recipe-instruction-text">Bake for 30 minutes.</span></li>
</ul>
</div>
</body></html>`;
    const result = parseSchemaOrg(load(html));
    expect(result?.instructions).toEqual([
      {stepNumber: 1, body: 'Mix the flour and water.'},
      {stepNumber: 2, body: 'Bake for 30 minutes.'},
    ]);
  });

  test('uses a plain heading element as a WPRM group heading when no name element exists', () => {
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Plain Heading Group","recipeYield":"4",
"recipeIngredient":["1 cup flour"],
"recipeInstructions":[{"text":"Mix."}]}
</script></head><body>
<div class="wprm-recipe-container">
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient-group"><h4>For the dough</h4></li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-unit">cup</span> <span class="wprm-recipe-ingredient-name">flour</span></li>
</ul>
</div>
</body></html>`;
    const result = parseSchemaOrg(load(html));
    expect(
      result?.ingredients.map(ingredient => [
        ingredient.kind ?? 'ingredient',
        ingredient.name,
      ]),
    ).toEqual([
      ['heading', 'For the dough'],
      ['ingredient', 'flour'],
    ]);
  });

  test('uses a WPRM group element own text as its heading when it has no name or heading element (#1285 tranche 6)', () => {
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Plain Text Group","recipeYield":"4",
"recipeIngredient":["1 cup flour"],
"recipeInstructions":[{"text":"Mix."}]}
</script></head><body>
<div class="wprm-recipe-container">
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient-group">For the topping</li>
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-unit">cup</span> <span class="wprm-recipe-ingredient-name">flour</span></li>
</ul>
</div>
</body></html>`;
    const result = parseSchemaOrg(load(html));
    expect(
      result?.ingredients.map(ingredient => [
        ingredient.kind ?? 'ingredient',
        ingredient.name,
      ]),
    ).toEqual([
      ['heading', 'For the topping'],
      ['ingredient', 'flour'],
    ]);
  });
});

describe('parseSchemaOrg coverage edges (#1285 tranche 7)', () => {
  test('falls back to the default servings when the yield text starts with zero', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Pasta',
        'recipeYield': '0 servings',
        'recipeIngredient': ['200g pasta'],
        'recipeInstructions': [{text: 'Boil water'}],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result).not.toBeNull();
    expect(result?.servings).toBe(4);
  });

  test('falls back to the default servings for a zero recipeYield', () => {
    const html = makeHtml(
      JSON.stringify({
        '@type': 'Recipe',
        'name': 'Pasta',
        'recipeYield': '0',
        'recipeIngredient': ['200g pasta'],
        'recipeInstructions': [{text: 'Boil water'}],
      }),
    );
    const result = parseSchemaOrg(load(html));
    expect(result).not.toBeNull();
    expect(result?.servings).toBe(4);
    expect(result?.yieldText).toBeNull();
  });

  test('reads a WPRM instruction written as bare element text', () => {
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Guacamole","recipeYield":"4",
"recipeIngredient":["1 avocado"],
"recipeInstructions":[{"text":"Mash everything"}]}
</script></head><body>
<div class="wprm-recipe-container">
<h2 class="wprm-recipe-name">Guacamole</h2>
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-name">avocado</span></li>
</ul>
<ul class="wprm-recipe-instructions">
<li class="wprm-recipe-instruction-group"><h4 class="wprm-recipe-instruction-group-name">Prep</h4></li>
<li class="wprm-recipe-instruction">Mash everything together.</li>
</ul>
</div>
</body></html>`;
    const result = parseSchemaOrg(load(html));
    expect(result).not.toBeNull();
    expect(result?.instructions.map(step => step.body)).toContain(
      'Mash everything together.',
    );
  });

  test('ignores a WPRM instruction list with headings but no steps', () => {
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Guacamole","recipeYield":"4",
"recipeIngredient":["1 avocado"],
"recipeInstructions":[{"text":"Mash everything"}]}
</script></head><body>
<div class="wprm-recipe-container">
<h2 class="wprm-recipe-name">Guacamole</h2>
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-name">avocado</span></li>
</ul>
<ul class="wprm-recipe-instructions">
<li class="wprm-recipe-instruction-group"><h4 class="wprm-recipe-instruction-group-name">Prep</h4></li>
</ul>
</div>
</body></html>`;
    const result = parseSchemaOrg(load(html));
    expect(result).not.toBeNull();
    expect(result?.instructions.map(step => step.body)).toEqual([
      'Mash everything',
    ]);
  });
});

describe('parseSchemaOrg WPRM group heading fallbacks (#1285 tranche 9)', () => {
  test('uses the group element text when the heading lives in a child span', () => {
    const html = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Grouped Steps","recipeYield":"4",
"recipeIngredient":["1 cup flour"],
"recipeInstructions":[{"text":"JSON-LD fallback step"}]}
</script></head><body>
<div class="wprm-recipe-container">
<ul class="wprm-recipe-ingredients">
<li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-unit">cup</span> <span class="wprm-recipe-ingredient-name">flour</span></li>
</ul>
<ul class="wprm-recipe-instructions">
<li class="wprm-recipe-instruction-group"><span>Make the dough</span></li>
<li class="wprm-recipe-instruction"><span class="wprm-recipe-instruction-text">Mix the flour and water.</span></li>
</ul>
</div>
</body></html>`;
    const result = parseSchemaOrg(load(html));
    expect(result?.instructions).toEqual([
      {stepNumber: 1, kind: 'heading', body: 'Make the dough'},
      {stepNumber: 2, body: 'Mix the flour and water.'},
    ]);
  });
});
