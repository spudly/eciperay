import {serializeForInlineScript} from './scriptJson.js';

describe('serializeForInlineScript', () => {
  test('serializes a plain value as JSON', () => {
    expect(serializeForInlineScript({title: 'Pasta', count: 2})).toBe(
      '{"title":"Pasta","count":2}',
    );
  });

  test('escapes `<` so a value cannot terminate the script element early', () => {
    const serialized = serializeForInlineScript({
      title: 'Evil </script><script>alert(1)</script>',
    });

    expect(serialized).not.toContain('</script>');
    expect(serialized).toContain('\\u003c/script>');
    // The escape is JSON-native: parsing restores the original value.
    expect(JSON.parse(serialized)).toEqual({
      title: 'Evil </script><script>alert(1)</script>',
    });
  });
});
