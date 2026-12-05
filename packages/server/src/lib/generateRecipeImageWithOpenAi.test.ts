import {jest} from '@jest/globals';

import {makeFetchResponse} from '../test/fetchResponse.js';

import {generateRecipeImageWithOpenAi} from './generateRecipeImageWithOpenAi.js';

type MockFetchResponse = Partial<Response> & {json?: () => Promise<unknown>};

type MockFetchOptions =
  | MockFetchResponse
  | {dalleImageResponse: MockFetchResponse};

const isDalleFetchOptions = (
  options: MockFetchOptions,
): options is {dalleImageResponse: MockFetchResponse} =>
  'dalleImageResponse' in options;

let validImageBuffer: Buffer;
let validImageBase64 = '';
let wrongSizeImageBuffer: Buffer;
let wrongSizeImageBase64 = '';

const toArrayBuffer = (buffer: Buffer): ArrayBuffer => {
  const copy = Uint8Array.from(buffer);
  return copy.buffer;
};

const mockFetch = (options: MockFetchOptions = {}) => {
  if (isDalleFetchOptions(options)) {
    return jest
      .fn<typeof fetch>()
      .mockResolvedValueOnce(makeFetchResponse({
        ok: true,
        text: () => Promise.resolve(''),
        json: () => Promise.resolve(({
          data: [{url: 'https://example.com/generated.png'}],
        })),
      }))
      .mockResolvedValueOnce(makeFetchResponse(options.dalleImageResponse));
  }

  return jest
    .fn<typeof fetch>()
    .mockResolvedValue(makeFetchResponse({
      ok: true,
      text: () => Promise.resolve(''),
      json: () => Promise.resolve(({
        data: [{b64_json: validImageBase64}],
        output_format: 'png',
      })),
      ...options,
    }));
};

const parseRequestBody = (body: string | null | undefined) => {
  if (typeof body !== 'string') {
    throw new TypeError('Expected string request body');
  }
  return JSON.parse(body) as unknown;
};

describe('generateRecipeImageWithOpenAi', () => {
  const originalKey = process.env['OPENAI_API_KEY'];
  const originalModel = process.env['OPENAI_IMAGE_MODEL'];

  beforeAll(async () => {
    const sharpModule = await import('sharp');
    const sharp = sharpModule.default;
    validImageBuffer = await sharp({
      create: {width: 1536, height: 1024, channels: 3, background: '#888888'},
    })
      .png()
      .toBuffer();
    validImageBase64 = validImageBuffer.toString('base64');
    wrongSizeImageBuffer = await sharp({
      create: {width: 1024, height: 1024, channels: 3, background: '#888888'},
    })
      .png()
      .toBuffer();
    wrongSizeImageBase64 = wrongSizeImageBuffer.toString('base64');
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env['OPENAI_API_KEY'];
    } else {
      process.env['OPENAI_API_KEY'] = originalKey;
    }
    if (originalModel === undefined) {
      delete process.env['OPENAI_IMAGE_MODEL'];
    } else {
      process.env['OPENAI_IMAGE_MODEL'] = originalModel;
    }
  });

  test('returns base64 image data from GPT image models', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    delete process.env['OPENAI_IMAGE_MODEL'];
    const fetchFn = mockFetch({});
    const result = await generateRecipeImageWithOpenAi(
      'Pasta on a plate',
      fetchFn,
    );
    expect(result).toEqual({
      imageBase64: validImageBase64,
      contentType: 'image/png',
    });
    const [, request] = fetchFn.mock.calls[0] ?? [];
    expect(parseRequestBody(request?.body as string | undefined)).toEqual({
      model: 'gpt-image-2.5-flare',
      prompt: 'Pasta on a plate',
      size: '1536x1024',
      quality: 'medium',
      output_format: 'png',
    });
  });

  test('rejects a base64 image that is not 1536x1024', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    delete process.env['OPENAI_IMAGE_MODEL'];
    const fetchFn = mockFetch({
      json: () => Promise.resolve(({
        data: [{b64_json: wrongSizeImageBase64}],
        output_format: 'png',
      })),
    });
    await expect(
      generateRecipeImageWithOpenAi('Pasta', fetchFn),
    ).rejects.toThrow(
      'Image generation returned 1024x1024, expected 1536x1024',
    );
  });

  test('rejects a base64 image that cannot be decoded', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    delete process.env['OPENAI_IMAGE_MODEL'];
    const fetchFn = mockFetch({
      json: () => Promise.resolve(({
        data: [{b64_json: 'aGVsbG8='}],
        output_format: 'png',
      })),
    });
    await expect(
      generateRecipeImageWithOpenAi('Pasta', fetchFn),
    ).rejects.toThrow('Image generation returned an unreadable image');
  });

  test('supports legacy dall-e models with response_format', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    process.env['OPENAI_IMAGE_MODEL'] = 'dall-e-3';
    const fetchFn = mockFetch({});
    await generateRecipeImageWithOpenAi('Pasta on a plate', fetchFn);
    const [, request] = fetchFn.mock.calls[0] ?? [];
    expect(parseRequestBody(request?.body as string | undefined)).toEqual({
      model: 'dall-e-3',
      prompt: 'Pasta on a plate',
      n: 1,
      size: '1024x1024',
      response_format: 'b64_json',
    });
  });

  test('defaults content type when a dall-e image URL omits headers', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    process.env['OPENAI_IMAGE_MODEL'] = 'dall-e-3';
    const fetchFn = mockFetch({
      dalleImageResponse: {
        ok: true,
        headers: new Headers(),
        arrayBuffer: () => Promise.resolve(toArrayBuffer(validImageBuffer)),
      },
    });
    const result = await generateRecipeImageWithOpenAi('Pasta', fetchFn);
    expect(result.contentType).toBe('image/png');
  });

  test('downloads image URLs for dall-e responses', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    process.env['OPENAI_IMAGE_MODEL'] = 'dall-e-3';
    const fetchFn = mockFetch({
      dalleImageResponse: {
        ok: true,
        headers: new Headers({'content-type': 'image/png'}),
        arrayBuffer: () => Promise.resolve(toArrayBuffer(validImageBuffer)),
      },
    });
    const result = await generateRecipeImageWithOpenAi('Pasta', fetchFn);
    expect(result).toEqual({
      imageBase64: validImageBase64,
      contentType: 'image/png',
    });
  });

  test('rejects a downloaded image that is not 1536x1024', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    process.env['OPENAI_IMAGE_MODEL'] = 'dall-e-3';
    const fetchFn = mockFetch({
      dalleImageResponse: {
        ok: true,
        headers: new Headers({'content-type': 'image/png'}),
        arrayBuffer: () =>
          Promise.resolve(toArrayBuffer(wrongSizeImageBuffer)),
      },
    });
    await expect(
      generateRecipeImageWithOpenAi('Pasta', fetchFn),
    ).rejects.toThrow(
      'Image generation returned 1024x1024, expected 1536x1024',
    );
  });

  test('throws when OPENAI_API_KEY is missing', async () => {
    delete process.env['OPENAI_API_KEY'];
    await expect(
      generateRecipeImageWithOpenAi('Pasta', mockFetch({})),
    ).rejects.toThrow('OPENAI_API_KEY is not configured');
  });

  test('throws when OpenAI returns an error response', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    const fetchFn = mockFetch({ok: false, text: () => Promise.resolve('rate limited')});
    await expect(
      generateRecipeImageWithOpenAi('Pasta', fetchFn),
    ).rejects.toThrow('Image generation failed: rate limited');
  });

  test('throws when OpenAI returns no image data', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    const fetchFn = mockFetch({json: () => Promise.resolve(({data: [{}]}))});
    await expect(
      generateRecipeImageWithOpenAi('Pasta', fetchFn),
    ).rejects.toThrow('Image generation returned no image');
  });

  test('throws when a dall-e image URL cannot be downloaded', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    process.env['OPENAI_IMAGE_MODEL'] = 'dall-e-3';
    const fetchFn = mockFetch({dalleImageResponse: {ok: false}});
    await expect(
      generateRecipeImageWithOpenAi('Pasta', fetchFn),
    ).rejects.toThrow('Image generation returned an unreadable image URL');
  });

  test('throws when a downloaded dall-e image is empty', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    process.env['OPENAI_IMAGE_MODEL'] = 'dall-e-3';
    const fetchFn = mockFetch({
      dalleImageResponse: {
        ok: true,
        headers: new Headers({'content-type': 'image/jpeg'}),
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
      },
    });
    await expect(
      generateRecipeImageWithOpenAi('Pasta', fetchFn),
    ).rejects.toThrow('Image generation returned an empty image');
  });

  test('maps jpeg and webp output formats', async () => {
    process.env['OPENAI_API_KEY'] = 'test-key';
    const fetchFn = mockFetch({
      json: () => Promise.resolve(({
        data: [{b64_json: validImageBase64}],
        output_format: 'jpeg',
      })),
    });
    const jpeg = await generateRecipeImageWithOpenAi('Pasta', fetchFn);
    expect(jpeg.contentType).toBe('image/jpeg');

    fetchFn.mockResolvedValueOnce(makeFetchResponse({
      ok: true,
      text: () => Promise.resolve(''),
      json: () => Promise.resolve(({
        data: [{b64_json: validImageBase64}],
        output_format: 'webp',
      })),
    }));
    const webp = await generateRecipeImageWithOpenAi('Pasta', fetchFn);
    expect(webp.contentType).toBe('image/webp');
  });
});
