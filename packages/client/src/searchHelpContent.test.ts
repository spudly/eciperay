import {recipeSearchHelp} from './searchHelpContent.js';

describe('recipeSearchHelp (#806, #845)', () => {
  test('carries the popover label, title, and intro', () => {
    expect(recipeSearchHelp.label).toBe('Search syntax');
    expect(recipeSearchHelp.title).toBe('Search syntax');
    expect(recipeSearchHelp.intro).toBe(
      'Combine plain words with qualifiers — every term must match.',
    );
  });

  test('documents the full #611 grammar, in order', () => {
    expect(recipeSearchHelp.entries.map(entry => entry.syntax)).toEqual([
      'chicken',
      '"chicken soup"',
      'title:soup',
      'tag:dinner,quick',
      '-ingredient:peanuts',
      'is:public',
      'calories:<600',
    ]);
  });

  test('every entry pairs its syntax with a non-empty description', () => {
    for (const entry of recipeSearchHelp.entries) {
      expect(entry.syntax.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(
      recipeSearchHelp.entries.find(entry => entry.syntax === 'is:public')
        ?.description,
    ).toBe('Limit by scope: public, shared, or mine.');
    expect(
      recipeSearchHelp.entries.find(
        entry => entry.syntax === 'calories:<600',
      )?.description,
    ).toContain('rating:, protein:, satiety:');
  });
});
