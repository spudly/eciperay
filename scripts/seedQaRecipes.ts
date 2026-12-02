import type {SeedRecipe} from './seedQaDataset.ts';

// The fixed QA seed recipe set (split from seedQaDataset.ts under
// #732 T12; no behavior changes).

// Every seeded title carries the QA data prefix from the QA protocol, so
// seed content is always recognisable (and removable) in the account. The
// set is deliberately small: one everyday recipe for list/detail/servings
// flows, one scalable recipe for scaling and cook-log flows, and one
// minimal recipe for search and empty-state contrasts.
export const QA_SEED_RECIPES: SeedRecipe[] = [
  {
    title: 'QA — Weeknight Tomato Pasta',
    description:
      'Seed recipe for QA sweeps: recipe list, detail, and servings flows.',
    servings: 4,
    prepTimeMin: 10,
    cookTimeMin: 20,
    ingredients: [
      {
        sortOrder: 0,
        name: 'spaghetti',
        quantity: 12,
        unit: 'oz',
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 1,
        name: 'crushed tomatoes',
        quantity: 28,
        unit: 'oz',
        notes: 'one can',
        isOptional: false,
      },
      {
        sortOrder: 2,
        name: 'garlic cloves',
        quantity: 3,
        unit: null,
        notes: 'minced',
        isOptional: false,
      },
      {
        sortOrder: 3,
        name: 'parmesan',
        quantity: null,
        unit: null,
        notes: 'to serve',
        isOptional: true,
      },
    ],
    instructions: [
      {stepNumber: 1, body: 'Boil salted water and cook the spaghetti.'},
      {
        stepNumber: 2,
        body: 'Simmer the tomatoes with the garlic for 15 minutes.',
      },
      {stepNumber: 3, body: 'Toss the pasta through the sauce and serve.'},
    ],
    tagIds: [],
  },
  {
    title: 'QA — Scaling Test Pancakes',
    description:
      'Seed recipe for QA sweeps: servings scaling and cook-log flows.',
    servings: 2,
    prepTimeMin: 5,
    cookTimeMin: 10,
    ingredients: [
      {
        sortOrder: 0,
        name: 'flour',
        quantity: 1.5,
        unit: 'cups',
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 1,
        name: 'milk',
        quantity: 1.25,
        unit: 'cups',
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 2,
        name: 'egg',
        quantity: 1,
        unit: null,
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 3,
        name: 'baking powder',
        quantity: 3.5,
        unit: 'tsp',
        notes: null,
        isOptional: false,
      },
    ],
    instructions: [
      {stepNumber: 1, body: 'Whisk the dry ingredients in a large bowl.'},
      {stepNumber: 2, body: 'Whisk in the milk and egg until just combined.'},
      {
        stepNumber: 3,
        body: 'Griddle ladles of batter until golden on both sides.',
      },
    ],
    tagIds: [],
  },
  {
    title: 'QA — Simple Garden Salad',
    description: 'Seed recipe for QA sweeps: search and filtering flows.',
    servings: 2,
    prepTimeMin: 10,
    cookTimeMin: 0,
    ingredients: [
      {
        sortOrder: 0,
        name: 'romaine hearts',
        quantity: 2,
        unit: null,
        notes: 'chopped',
        isOptional: false,
      },
      {
        sortOrder: 1,
        name: 'olive oil',
        quantity: 2,
        unit: 'tbsp',
        notes: null,
        isOptional: false,
      },
      {
        sortOrder: 2,
        name: 'lemon',
        quantity: 1,
        unit: null,
        notes: 'juiced',
        isOptional: false,
      },
    ],
    instructions: [
      {stepNumber: 1, body: 'Chop the romaine and place it in a bowl.'},
      {stepNumber: 2, body: 'Dress with the olive oil and lemon juice.'},
    ],
    tagIds: [],
  },
];
