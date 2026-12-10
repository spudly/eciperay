import {
  groupRecipesByFirstLetter,
  groupRecipesByTag,
  parseRecipeBrowseMode,
  recipeBrowseModeFromPageValue,
  recipeBrowseModeToPageValue,
} from './browseModes.js';

const recipe = (title: string, tags: string[] = []) => ({
  title,
  tags: tags.map(name => ({name})),
});

describe('groupRecipesByTag (#794 tranche 3)', () => {
  test('groups by tag name, alphabetically, preserving input order', () => {
    const sections = groupRecipesByTag(
      [
        recipe('Pasta', ['Dinner']),
        recipe('Salad', ['Lunch']),
        recipe('Soup', ['Dinner']),
      ],
      'Untagged',
    );
    expect(sections.map(s => s.title)).toEqual(['Dinner', 'Lunch']);
    expect(sections[0]?.items.map(r => r.title)).toEqual(['Pasta', 'Soup']);
  });

  test('a multi-tag recipe appears under each of its tags', () => {
    const sections = groupRecipesByTag(
      [recipe('Tacos', ['Dinner', 'Mexican'])],
      'Untagged',
    );
    expect(sections.map(s => s.title)).toEqual(['Dinner', 'Mexican']);
    expect(sections.every(s => s.items[0]?.title === 'Tacos')).toBe(true);
  });

  test('tag-less recipes land in the untagged section, last', () => {
    const sections = groupRecipesByTag(
      [recipe('Plain'), recipe('Tagged', ['Dinner']), recipe('Also plain')],
      'Untagged',
    );
    expect(sections.map(s => s.title)).toEqual(['Dinner', 'Untagged']);
    expect(sections[1]?.items.map(r => r.title)).toEqual([
      'Plain',
      'Also plain',
    ]);
  });

  test('no untagged section when every recipe is tagged', () => {
    const sections = groupRecipesByTag([recipe('A', ['X'])], 'Untagged');
    expect(sections.map(s => s.title)).toEqual(['X']);
  });

  test('recipes with missing or null tags are untagged', () => {
    const sections = groupRecipesByTag(
      [{title: 'No tags field'}, {title: 'Null tags', tags: null}],
      'Untagged',
    );
    expect(sections).toHaveLength(1);
    expect(sections[0]?.title).toBe('Untagged');
    expect(sections[0]?.items.map(r => r.title)).toEqual([
      'No tags field',
      'Null tags',
    ]);
  });

  test('duplicate and blank tag names collapse', () => {
    const sections = groupRecipesByTag(
      [recipe('A', ['Dinner', ' Dinner ', ''])],
      'Untagged',
    );
    expect(sections).toEqual([{title: 'Dinner', items: [expect.anything()]}]);
    expect(sections[0]?.items).toHaveLength(1);
  });
});

describe('groupRecipesByFirstLetter (#794 tranche 3)', () => {
  test('sorts by title and groups by first letter', () => {
    const sections = groupRecipesByFirstLetter([
      recipe('banana bread'),
      recipe('Apple pie'),
      recipe('avocado toast'),
      recipe('Chili'),
    ]);
    expect(sections.map(s => s.title)).toEqual(['A', 'B', 'C']);
    expect(sections[0]?.items.map(r => r.title)).toEqual([
      'Apple pie',
      'avocado toast',
    ]);
  });

  test('non-letter titles group under #, presented last', () => {
    const sections = groupRecipesByFirstLetter([
      recipe('7-layer dip'),
      recipe('Apple pie'),
    ]);
    expect(sections.map(s => s.title)).toEqual(['A', '#']);
  });

  test('identical titles keep their relative order in one section', () => {
    const sections = groupRecipesByFirstLetter([
      recipe('Soup'),
      recipe('Soup'),
      recipe('Salad'),
    ]);
    expect(sections.map(s => s.title)).toEqual(['S']);
    expect(sections[0]?.items).toHaveLength(3);
  });

  test('does not mutate the input order', () => {
    const input = [recipe('Zebra'), recipe('Apple')];
    groupRecipesByFirstLetter(input);
    expect(input.map(r => r.title)).toEqual(['Zebra', 'Apple']);
  });
});

describe('parseRecipeBrowseMode (#794 tranche 3)', () => {
  test('reads a valid mode from location state', () => {
    expect(parseRecipeBrowseMode({recipeBrowseMode: 'a-z'})).toBe('a-z');
    expect(parseRecipeBrowseMode({recipeBrowseMode: 'categories'})).toBe(
      'categories',
    );
    expect(parseRecipeBrowseMode({recipeBrowseMode: 'ingredient'})).toBe(
      'ingredient',
    );
    expect(parseRecipeBrowseMode({recipeBrowseMode: 'all'})).toBe('all');
  });

  test('rejects anything else', () => {
    const noCarrier: unknown = undefined;
    expect(parseRecipeBrowseMode(noCarrier)).toBeUndefined();
    expect(parseRecipeBrowseMode(null)).toBeUndefined();
    expect(parseRecipeBrowseMode('a-z')).toBeUndefined();
    expect(parseRecipeBrowseMode({})).toBeUndefined();
    expect(parseRecipeBrowseMode({recipeBrowseMode: 'grid'})).toBeUndefined();
    expect(parseRecipeBrowseMode({recipeBrowseMode: 3})).toBeUndefined();
  });
});

describe('page-value translation (#794 tranche 3 host adoption)', () => {
  test('a-z is the only mode whose spelling changes at the DS boundary', () => {
    expect(recipeBrowseModeToPageValue('a-z')).toBe('az');
    expect(recipeBrowseModeToPageValue('all')).toBe('all');
    expect(recipeBrowseModeToPageValue('categories')).toBe('categories');
    expect(recipeBrowseModeToPageValue('ingredient')).toBe('ingredient');
    expect(recipeBrowseModeFromPageValue('az')).toBe('a-z');
    expect(recipeBrowseModeFromPageValue('all')).toBe('all');
    expect(recipeBrowseModeFromPageValue('categories')).toBe('categories');
    expect(recipeBrowseModeFromPageValue('ingredient')).toBe('ingredient');
  });
});
