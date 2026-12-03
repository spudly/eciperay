import sharp from 'sharp';

type FetchFn = typeof fetch;

type OpenAIImageResponse = {
  data?: {b64_json?: string; url?: string}[];
  output_format?: 'png' | 'jpeg' | 'webp';
};

const DEFAULT_IMAGE_MODEL = 'gpt-image-2.5-flare';

const EXPECTED_IMAGE_WIDTH = 1200;
const EXPECTED_IMAGE_HEIGHT = 1200;

const contentTypeFromFormat = (format: string | undefined): string => {
  if (format === 'jpeg') {
    return 'image/jpeg';
  }
  if (format === 'webp') {
    return 'image/webp';
  }
  return 'image/png';
};

const isGptImageModel = (model: string) => model.startsWith('gpt-image');

const buildRequestBody = (model: string, prompt: string) => {
  if (isGptImageModel(model)) {
    return {
      model,
      prompt,
      size: `${EXPECTED_IMAGE_WIDTH}x${EXPECTED_IMAGE_HEIGHT}`,
      quality: 'medium',
      output_format: 'png',
    };
  }
  return {model, prompt, n: 1, size: '1024x1024', response_format: 'b64_json'};
};

const assertExpectedImageDimensions = async (
  imageBase64: string,
): Promise<void> => {
  let width: number | undefined;
  let height: number | undefined;
  try {
    const metadata = await sharp(
      Buffer.from(imageBase64, 'base64'),
    ).metadata();
    width = metadata.width;
    height = metadata.height;
  } catch {
    throw new Error('Image generation returned an unreadable image');
  }
  if (width === undefined || height === undefined) {
    throw new Error('Image generation returned an unreadable image');
  }
  if (width !== EXPECTED_IMAGE_WIDTH || height !== EXPECTED_IMAGE_HEIGHT) {
    throw new Error(
      `Image generation returned ${width}x${height}, expected ${EXPECTED_IMAGE_WIDTH}x${EXPECTED_IMAGE_HEIGHT}`,
    );
  }
};

const downloadImageAsBase64 = async (
  url: string,
  fetchFn: FetchFn,
): Promise<{imageBase64: string; contentType: string}> => {
  const response = await fetchFn(url);
  if (!response.ok) {
    throw new Error('Image generation returned an unreadable image URL');
  }
  const contentType =
    response.headers.get('content-type')?.split(';')[0]?.trim() ?? 'image/png';
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length === 0) {
    throw new Error('Image generation returned an empty image');
  }
  return {imageBase64: buffer.toString('base64'), contentType};
};

export const generateRecipeImageWithOpenAi = async (
  prompt: string,
  fetchFn: FetchFn = fetch,
): Promise<{imageBase64: string; contentType: string}> => {
  const apiKey = process.env['OPENAI_API_KEY'];
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured');
  }
  const model = process.env['OPENAI_IMAGE_MODEL'] ?? DEFAULT_IMAGE_MODEL;
  const response = await fetchFn(
    'https://api.openai.com/v1/images/generations',
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildRequestBody(model, prompt)),
    },
  );
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Image generation failed: ${detail}`);
  }
  const json = (await response.json()) as OpenAIImageResponse;
  const image = json.data?.[0];
  let result: {imageBase64: string; contentType: string};
  if (image?.b64_json) {
    result = {
      imageBase64: image.b64_json,
      contentType: contentTypeFromFormat(json.output_format),
    };
  } else if (image?.url) {
    result = await downloadImageAsBase64(image.url, fetchFn);
  } else {
    throw new Error('Image generation returned no image');
  }
  await assertExpectedImageDimensions(result.imageBase64);
  return result;
};
