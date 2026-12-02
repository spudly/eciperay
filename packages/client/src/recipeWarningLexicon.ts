import {
  allTokensPresent,
  formsOf,
  ingredientNameTokens,
} from './recipeWarningTokens.js';

const MISSING_INGREDIENT_LEXICON: readonly string[] = [
  'bacon',
  'baking powder',
  'baking soda',
  'basil',
  'bay leaves',
  'beef',
  'bell pepper',
  'black beans',
  'bread',
  'broccoli',
  'brown sugar',
  'butter',
  'cabbage',
  'canola oil',
  'carrot',
  'cauliflower',
  'celery',
  'cheese',
  'chicken',
  'chicken broth',
  'chicken stock',
  'chili powder',
  'cilantro',
  'cinnamon',
  'cocoa powder',
  'coconut milk',
  'coconut oil',
  'corn',
  'cornstarch',
  'cream',
  'cream cheese',
  'cucumber',
  'cumin',
  'egg',
  'flour',
  'garlic',
  'ginger',
  'ground beef',
  'ground turkey',
  'ham',
  'heavy cream',
  'honey',
  'lemon juice',
  'lemon zest',
  'lettuce',
  'lime juice',
  'maple syrup',
  'mayonnaise',
  'milk',
  'mushroom',
  'mustard',
  'nutmeg',
  'oats',
  'olive oil',
  'onion',
  'oregano',
  'paprika',
  'parmesan',
  'parsley',
  'pasta',
  'peanut butter',
  'peas',
  'pecans',
  'pineapple',
  'pork',
  'potato',
  'powdered sugar',
  'quinoa',
  'raisins',
  'rice',
  'salmon',
  'sausage',
  'sesame oil',
  'shallot',
  'shrimp',
  'sour cream',
  'soy sauce',
  'spinach',
  'sugar',
  'sweet potato',
  'thyme',
  'tomato',
  'tomato paste',
  'tomato sauce',
  'tortilla',
  'tuna',
  'vanilla extract',
  'vegetable broth',
  'vegetable oil',
  'vegetable stock',
  'vinegar',
  'walnuts',
  'yeast',
  'zucchini',
];

export const lexiconEntries = MISSING_INGREDIENT_LEXICON.map(name => ({
  name,
  tokens: ingredientNameTokens(name),
})).sort((a, b) => b.tokens.length - a.tokens.length);

/**
 * Collective terms (#768): words and phrases that refer to a group of
 * ingredients without naming any of them ("add the spices", "the
 * cheeses", "the dry ingredients"). Stephen's rule (2026-12-02,
 * revising the #768 plan): a step should name each ingredient
 * individually, so ANY collective reference warns — the detection is
 * deliberately broad because the warning is advisory. Tokens are the
 * raw step-text tokens (no preparation/qualifier stripping): these
 * entries match instruction prose, not ingredient names.
 */
const COLLECTIVE_TERMS: readonly string[] = [
  'aromatics',
  'cheeses',
  'dry ingredients',
  'fruits',
  'herbs',
  'ingredients',
  'liquid ingredients',
  'liquids',
  'meats',
  'nuts',
  'remaining ingredients',
  'seasonings',
  'spice blend',
  'spice mix',
  'spice mixture',
  'spices',
  'vegetables',
  'veggies',
  'wet ingredients',
];

export const collectiveEntries = COLLECTIVE_TERMS.map(name => ({
  name,
  tokens: name.split(' '),
})).sort((a, b) => b.tokens.length - a.tokens.length);

/** True when a listed ingredient's name covers a lexicon term (or vice versa). */
export const lexiconTermCovered = (
  termTokens: string[],
  listedTokenSets: string[][],
): boolean =>
  listedTokenSets.some(listed => {
    const listedForms = formsOf(listed);
    const termForms = formsOf(termTokens);
    return (
      allTokensPresent(termTokens, listedForms) ||
      allTokensPresent(listed, termForms)
    );
  });

