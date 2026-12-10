import {
  ingredientNameTokens,
  normalizeText,
  occurrenceStarts,
  singularize,
  tokenize,
} from './recipeWarningTokens.js';

describe('tokenize', () => {
  test('returns no tokens for text that normalizes to empty', () => {
    expect(tokenize('')).toEqual([]);
    expect(tokenize('!!!')).toEqual([]);
    expect(tokenize('   ')).toEqual([]);
  });

  test('normalizes case and punctuation into space-separated tokens', () => {
    expect(tokenize('Flour,  SUGAR!')).toEqual(['flour', 'sugar']);
    expect(normalizeText('  Olive-Oil ')).toBe('olive oil');
  });
});

describe('singularize', () => {
  test('strips two letters for -oes, -ches, and -shes endings', () => {
    expect(singularize('tomatoes')).toBe('tomato');
    expect(singularize('peaches')).toBe('peach');
    expect(singularize('dishes')).toBe('dish');
  });

  test('rewrites -ies to -y for tokens longer than three letters', () => {
    expect(singularize('berries')).toBe('berry');
    expect(singularize('cherries')).toBe('cherry');
  });

  test('a three-letter -ies token falls through to the plain -s rule', () => {
    expect(singularize('ies')).toBe('ie');
  });

  test('strips a plain trailing -s but leaves -ss and short tokens alone', () => {
    expect(singularize('eggs')).toBe('egg');
    expect(singularize('glass')).toBe('glass');
    expect(singularize('s')).toBe('s');
    expect(singularize('flour')).toBe('flour');
  });
});

describe('ingredientNameTokens', () => {
  test('drops preparation and qualifier words, keeping the ingredient', () => {
    expect(ingredientNameTokens('Freshly chopped red onion')).toEqual([
      'onion',
    ]);
  });

  test('falls back to all tokens when every word is a preparation or qualifier word', () => {
    expect(ingredientNameTokens('fresh chopped')).toEqual([
      'fresh',
      'chopped',
    ]);
    expect(ingredientNameTokens('red white')).toEqual(['red', 'white']);
  });

  test('an empty name yields no tokens', () => {
    expect(ingredientNameTokens('')).toEqual([]);
  });
});

describe('occurrenceStarts', () => {
  test('finds consecutive phrase occurrences, tolerating plurals', () => {
    expect(occurrenceStarts(['fold', 'in', 'sweet', 'potatoes'], ['sweet', 'potato'])).toEqual([2]);
    expect(occurrenceStarts(['sesame', 'dressing', 'chili', 'oil'], ['sesame', 'oil'])).toEqual([]);
  });

  test('finds repeated and single-token occurrences', () => {
    expect(occurrenceStarts(['oil', 'and', 'oil'], ['oil'])).toEqual([0, 2]);
    expect(occurrenceStarts([], ['oil'])).toEqual([]);
  });
});
