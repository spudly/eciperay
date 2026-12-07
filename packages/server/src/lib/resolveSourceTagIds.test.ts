import {jest} from '@jest/globals';

const mockServerLog = jest.fn();

jest.unstable_mockModule('./posthogLogs.js', () => ({
  serverLog: mockServerLog,
}));

const {
  findDroppedSourceTagNames,
  logDroppedSourceTagNames,
  resolveSourceTagIds,
} = await import('./resolveSourceTagIds.js');

const availableTags = [
  {id: 'tag-dinner', name: 'Dinner'},
  {id: 'tag-italian', name: 'Italian'},
  {id: 'tag-quick', name: 'Quick'},
];

describe('resolveSourceTagIds', () => {
  test('returns matched ids in source order, skipping unmatched names', () => {
    expect(
      resolveSourceTagIds(['Italian', 'weeknight', 'Dinner'], availableTags),
    ).toEqual(['tag-italian', 'tag-dinner']);
  });

  test('matches case-insensitively and trims', () => {
    expect(resolveSourceTagIds([' dinner ', 'ITALIAN'], availableTags)).toEqual(
      ['tag-dinner', 'tag-italian'],
    );
  });

  test('dedupes names that resolve to the same tag', () => {
    expect(resolveSourceTagIds(['Dinner', 'dinner'], availableTags)).toEqual([
      'tag-dinner',
    ]);
  });

  test('returns [] for empty or missing source names', () => {
    expect(resolveSourceTagIds([], availableTags)).toEqual([]);
    expect(resolveSourceTagIds(undefined, availableTags)).toEqual([]);
    expect(resolveSourceTagIds(['Dinner'], [])).toEqual([]);
  });
});

describe('findDroppedSourceTagNames', () => {
  test('returns the names that matched no tag, in source order', () => {
    expect(
      findDroppedSourceTagNames(
        ['Dinner', 'weeknight', 'Ethiopian'],
        availableTags,
      ),
    ).toEqual(['weeknight', 'Ethiopian']);
  });

  test('treats a case-insensitive match as not dropped', () => {
    expect(findDroppedSourceTagNames(['dinner'], availableTags)).toEqual([]);
  });

  test('returns [] when there are no source names', () => {
    expect(findDroppedSourceTagNames(undefined, availableTags)).toEqual([]);
  });
});

describe('logDroppedSourceTagNames', () => {
  test('logs one line per dropped value with the recipe id attached', () => {
    mockServerLog.mockClear();
    logDroppedSourceTagNames('recipe-1', ['weeknight', 'Ethiopian']);
    expect(mockServerLog).toHaveBeenCalledTimes(2);
    expect(mockServerLog).toHaveBeenCalledWith(
      'info',
      'Import source tag dropped',
      {
        event: 'recipe_import_source_tag_dropped',
        recipe_id: 'recipe-1',
        dropped_tag_name: 'weeknight',
      },
    );
    expect(mockServerLog).toHaveBeenCalledWith(
      'info',
      'Import source tag dropped',
      {
        event: 'recipe_import_source_tag_dropped',
        recipe_id: 'recipe-1',
        dropped_tag_name: 'Ethiopian',
      },
    );
  });

  test('logs nothing when nothing was dropped', () => {
    mockServerLog.mockClear();
    logDroppedSourceTagNames('recipe-1', []);
    expect(mockServerLog).not.toHaveBeenCalled();
  });
});
