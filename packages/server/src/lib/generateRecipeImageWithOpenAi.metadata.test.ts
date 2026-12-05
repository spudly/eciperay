import {jest} from '@jest/globals';

import {makeFetchResponse} from '../test/fetchResponse.js';

// sharp is mocked to return dimension-less metadata: a decodable
// image whose format carries no width/height (the one shape the
// real-sharp tests cannot produce), which the generator must reject
// as unreadable rather than trust (#845).
jest.unstable_mockModule('sharp', () => ({
  default: () => ({
    metadata: () => Promise.resolve({format: 'png'}),
  }),
}));

const {generateRecipeImageWithOpenAi} =
  await import('./generateRecipeImageWithOpenAi.js');

describe('generateRecipeImageWithOpenAi (dimension-less metadata, #845)', () => {
  const originalKey = process.env['OPENAI_API_KEY'];

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env['OPENAI_API_KEY'];
    } else {
      process.env['OPENAI_API_KEY'] = originalKey;
    }
  });

  test('rejects an image whose metadata has no dimensions', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    const fetchFn = jest.fn<typeof fetch>().mockResolvedValue(
      makeFetchResponse({
        ok: true,
        text: () => Promise.resolve(''),
        json: () =>
          Promise.resolve({
            data: [{b64_json: 'aGVsbG8='}],
            output_format: 'png',
          }),
      }),
    );
    await expect(
      generateRecipeImageWithOpenAi('Pasta', fetchFn),
    ).rejects.toThrow('Image generation returned an unreadable image');
  });
});
