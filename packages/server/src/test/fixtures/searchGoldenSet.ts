/**
 * Golden corpus for recipe search (#841).
 *
 * A fixed recipe fixture set plus a fixed query list, where every query
 * names the recipes it MUST return (expected hits) and the recipes it must
 * NOT return (known non-matches). The corpus is exercised against the real
 * search SQL by searchGoldenSet.test.ts — including Postgres's real
 * pg_trgm `similarity()` — so a future fuzzy-matching or threshold change
 * that re-admits a known false match (or drops a known hit) fails the
 * suite instead of shipping.
 *
 * The known non-matches are the artifacts from #827's investigation:
 * searching "salmon" matched most of the library because
 * similarity('salt', 'salmon') ≈ 0.33 cleared the old 0.3 threshold and
 * nearly every recipe lists salt; the relevance tail also surfaced the
 * lemon-class near-misses (Salt Water Taffy, Lemon Scones, Lemon Sponge
 * for unrelated queries). Recipes are keyed by a stable slug-like key;
 * the test maps keys to the rows it seeds.
 */
export type GoldenRecipeFixture = {
  key: string;
  title: string;
  description: string;
  ingredients: string[];
  tags: string[];
};

export type GoldenSearchCase = {
  query: string;
  /** Recipe keys the query must return — the complete result set. */
  expected: string[];
  /**
   * Recipe keys the query must NOT return, named individually so a
   * regression failure identifies the artifact class that came back.
   * (Asserted in addition to the exact result-set check.)
   */
  excluded: string[];
  note: string;
};

export const GOLDEN_RECIPES: GoldenRecipeFixture[] = [
  {
    key: 'grilled-salmon',
    title: 'Grilled Salmon',
    description: 'Weeknight salmon with a lemon garlic butter.',
    ingredients: ['salmon fillet', 'lemon', 'garlic', 'butter', 'salt'],
    tags: ['dinner'],
  },
  {
    key: 'salmon-cakes',
    title: 'Salmon Cakes',
    description: 'Crisp patties with herbs and a quick slaw.',
    ingredients: ['canned salmon', 'breadcrumbs', 'egg', 'mayonnaise', 'salt'],
    tags: ['appetizer'],
  },
  {
    // #827 screenshot: a salt-only recipe "salmon" used to return.
    key: 'pumpkin-bread',
    title: 'Pumpkin Bread',
    description: 'Spiced loaf for fall baking.',
    ingredients: ['flour', 'pumpkin puree', 'sugar', 'salt', 'cinnamon'],
    tags: [],
  },
  {
    // #827 screenshot: a salt-only recipe "salmon" used to return.
    key: 'kung-pao-chicken',
    title: 'Kung Pao Chicken',
    description: 'Spicy stir fry with peanuts.',
    ingredients: ['chicken', 'peanuts', 'soy sauce', 'dried chilies', 'salt'],
    tags: ['dinner'],
  },
  {
    // #827 screenshot: a salt-only recipe "salmon" used to return.
    key: 'sichuan-green-beans',
    title: 'Sichuan Dry Fried Green Beans',
    description: 'Blistered beans with chili crisp.',
    ingredients: ['green beans', 'garlic', 'sichuan pepper', 'salt'],
    tags: [],
  },
  {
    // #827: surfaced in the "salmon" relevance tail via its salt.
    key: 'salt-water-taffy',
    title: 'Salt Water Taffy',
    description: 'Chewy boardwalk candy.',
    ingredients: ['sugar', 'corn syrup', 'salt', 'butter'],
    tags: [],
  },
  {
    key: 'lemon-scones',
    title: 'Lemon Scones',
    description: 'Bright, buttery scones for brunch.',
    ingredients: ['flour', 'lemon zest', 'butter', 'sugar', 'salt'],
    tags: ['brunch'],
  },
  {
    key: 'lemon-sponge',
    title: 'Lemon Sponge',
    description: 'Featherlight sponge cake.',
    ingredients: ['eggs', 'flour', 'lemon', 'sugar', 'salt'],
    tags: [],
  },
  {
    key: 'chicken-soup',
    title: 'Chicken Soup',
    description: 'Classic comfort soup with noodles.',
    ingredients: ['chicken', 'carrots', 'celery', 'onion', 'salt'],
    tags: ['dinner'],
  },
  {
    key: 'lemon-garlic-chicken',
    title: 'Lemon Garlic Chicken',
    description: 'Pan sauce with lemon and garlic.',
    ingredients: ['chicken', 'lemon', 'garlic', 'butter', 'salt'],
    tags: [],
  },
  {
    // Lemon near-miss class: "lime" must not fuzzy-match "lemon".
    key: 'key-lime-pie',
    title: 'Key Lime Pie',
    description: 'Tangy chilled pie with a crumb crust.',
    ingredients: [
      'key lime juice',
      'condensed milk',
      'graham cracker crumbs',
      'butter',
    ],
    tags: [],
  },
  {
    // Lemon near-miss class: "melon" must not fuzzy-match "lemon".
    key: 'melon-salad',
    title: 'Melon Salad',
    description: 'Chilled melon with mint.',
    ingredients: ['melon', 'mint', 'lime'],
    tags: ['side'],
  },
];

export const GOLDEN_SEARCH_CASES: GoldenSearchCase[] = [
  {
    query: 'salmon',
    expected: ['grilled-salmon', 'salmon-cakes'],
    excluded: [
      // Every recipe whose only connection is a salt ingredient (#827):
      // similarity('salt', 'salmon') ≈ 0.33 must stay below the bar.
      'pumpkin-bread',
      'kung-pao-chicken',
      'sichuan-green-beans',
      'salt-water-taffy',
      'lemon-scones',
      'lemon-sponge',
      'chicken-soup',
      'lemon-garlic-chicken',
      'key-lime-pie',
      'melon-salad',
    ],
    note: '#827 regression: salt-only recipes must not match "salmon"',
  },
  {
    query: 'lemon',
    expected: [
      'grilled-salmon',
      'lemon-scones',
      'lemon-sponge',
      'lemon-garlic-chicken',
    ],
    excluded: [
      // The lemon near-miss class: lime and melon are not lemon.
      'key-lime-pie',
      'melon-salad',
      'salmon-cakes',
      'pumpkin-bread',
      'salt-water-taffy',
    ],
    note: 'exact lemon hits only; lime/melon near-misses stay out',
  },
  {
    query: 'chiken',
    expected: ['kung-pao-chicken', 'chicken-soup', 'lemon-garlic-chicken'],
    excluded: ['grilled-salmon', 'salmon-cakes', 'pumpkin-bread'],
    note: '#612 typo tolerance: "chiken" still finds the chicken recipes',
  },
  {
    query: 'lemmon',
    expected: [
      'grilled-salmon',
      'lemon-scones',
      'lemon-sponge',
      'lemon-garlic-chicken',
    ],
    excluded: ['key-lime-pie', 'melon-salad', 'salmon-cakes'],
    note: 'typo tolerance extends to ingredients: "lemmon" finds lemon',
  },
  {
    query: 'chicken',
    expected: ['kung-pao-chicken', 'chicken-soup', 'lemon-garlic-chicken'],
    excluded: ['grilled-salmon', 'salmon-cakes', 'salt-water-taffy'],
    note: 'plain exact free-text baseline',
  },
  {
    query: '"lemon scones"',
    expected: ['lemon-scones'],
    excluded: ['lemon-sponge', 'lemon-garlic-chicken', 'grilled-salmon'],
    note: 'quoted phrase matches contiguously and never widens fuzzy',
  },
  {
    query: 'lemon -scones',
    expected: ['grilled-salmon', 'lemon-sponge', 'lemon-garlic-chicken'],
    excluded: ['lemon-scones', 'key-lime-pie', 'melon-salad'],
    note: 'negation removes the scones without widening the lemon match',
  },
  {
    query: 'ingredient:salmon',
    expected: ['grilled-salmon', 'salmon-cakes'],
    excluded: ['pumpkin-bread', 'kung-pao-chicken', 'salt-water-taffy'],
    note: 'field qualifier stays exact: salt is not salmon',
  },
  {
    query: 'tag:dinner',
    expected: ['grilled-salmon', 'kung-pao-chicken', 'chicken-soup'],
    excluded: ['salmon-cakes', 'lemon-scones', 'melon-salad'],
    note: 'tag qualifier matches the tagged recipes only',
  },
];
