import {
  contentTypeForFormat,
  deleteResizedVariants,
  deleteResizedVariantsForPublicUrl,
  imageKeyFromPublicUrl,
  isValidImageKey,
  parseImageWidth,
  sharpResize,
  variantKeyFor,
  type ImageStorage,
} from './imageResizer.js';

describe('parseImageWidth', () => {
  test('accepts bounds and rejects invalid', () => {
    expect(parseImageWidth('16')).toBe(16);
    expect(parseImageWidth('1600')).toBe(1600);
    expect(parseImageWidth('15')).toBeNull();
    expect(parseImageWidth('1601')).toBeNull();
    expect(parseImageWidth('abc')).toBeNull();
    expect(parseImageWidth()).toBeNull();
    expect(parseImageWidth(400)).toBeNull();
  });
});

describe('helpers', () => {
  test('variant key and validation and format mapping', () => {
    expect(variantKeyFor('u/r', 400)).toBe('u/r__w400.webp');
    expect(isValidImageKey('u/r')).toBe(true);
    expect(isValidImageKey('../x')).toBe(false);
    expect(isValidImageKey('')).toBe(false);
    expect(isValidImageKey('/x')).toBe(false);
    expect(contentTypeForFormat('png')).toBe('image/png');
    expect(contentTypeForFormat('jpeg')).toBe('image/jpeg');
    expect(contentTypeForFormat()).toBe('image/jpeg');
    expect(contentTypeForFormat('unknown')).toBe('image/jpeg');
  });

  test('sharpResize resizes a real png without enlargement, re-encoding to WebP', async () => {
    const sharpModule = await import('sharp');
    const sharp = sharpModule.default;
    const input = await sharp({
      create: {width: 100, height: 50, channels: 3, background: '#888888'},
    })
      .png()
      .toBuffer();
    const out = await sharpResize(input, 50);
    expect(out.contentType).toBe('image/webp');
    const meta = await sharp(out.buffer).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(50);
    const notEnlarged = await sharpResize(input, 1600);
    const notEnlargedMeta = await sharp(notEnlarged.buffer).metadata();
    expect(notEnlargedMeta.width).toBe(100);
  });

  test('sharpResize shrinks a photo-like PNG to a fraction of its bytes (#1334)', async () => {
    const sharpModule = await import('sharp');
    const sharp = sharpModule.default;
    // Random-noise pixels stand in for a photographic PNG: PNG cannot
    // compress them, WebP q80 compresses them hard — the same gap that
    // made the served w=1200 hero variant 2,360 KiB of PNG vs ~110 KiB
    // of WebP on the live recipe page.
    const width = 400;
    const height = 267;
    const raw = Buffer.alloc(width * height * 3);
    for (let i = 0; i < raw.length; i += 1) {
      raw[i] = Math.floor(Math.random() * 256);
    }
    const input = await sharp(raw, {raw: {width, height, channels: 3}})
      .png()
      .toBuffer();
    const out = await sharpResize(input, width);
    expect(out.buffer.length).toBeLessThan(input.length / 2);
  });

  test('sharpResize applies EXIF orientation before resizing', async () => {
    const sharpModule = await import('sharp');
    const sharp = sharpModule.default;
    // Stored pixels are 100x50, but EXIF orientation 6 means the image
    // displays rotated: its oriented dimensions are 50 wide x 100 tall.
    const input = await sharp({
      create: {width: 100, height: 50, channels: 3, background: '#888888'},
    })
      .jpeg()
      .withMetadata({orientation: 6})
      .toBuffer();
    const out = await sharpResize(input, 50);
    const meta = await sharp(out.buffer).metadata();
    // Without autoOrient this would be 50x25 (stored pixels resized as-is).
    expect(meta.width).toBe(50);
    expect(meta.height).toBe(100);
  });
});

describe('deleteResizedVariants', () => {
  const makeStorage = (listed: string[]): ImageStorage & {removed: string[][]} => {
    const removed: string[][] = [];
    return {
      removed,
      download: () => Promise.resolve(null),
      upload: () => Promise.resolve(),
      list: () => Promise.resolve(listed),
      remove: keys => {
        removed.push(keys);
      
return Promise.resolve();
},
    };
  };

  test('lists by prefix and removes only variants', async () => {
    const storage = makeStorage(['u/r__w400', 'u/r__w800.webp', 'u/other__w400']);
    // list mock returns names as full keys here; filter keeps u/r__w*
    // (both legacy bare-width keys and current .webp keys)
    await expect(deleteResizedVariants('u/r', storage)).resolves.toEqual([
      'u/r__w400',
      'u/r__w800.webp',
    ]);
    expect(storage.removed).toEqual([['u/r__w400', 'u/r__w800.webp']]);
  });

  test('no variants removes nothing', async () => {
    const storage = makeStorage([]);
    await expect(deleteResizedVariants('u/r', storage)).resolves.toEqual([]);
    expect(storage.removed).toEqual([]);
  });

  test('storage errors are swallowed', async () => {
    const storage = makeStorage([]);
    storage.list = () => {
      return Promise.reject( new Error('list failed'));
    };
    await expect(deleteResizedVariants('u/r', storage)).resolves.toEqual([]);
  });

  test('public URL extraction and invalidation', async () => {
    expect(
      imageKeyFromPublicUrl(
        'https://x.supabase.co/storage/v1/object/public/recipe-images/u/r?x=1',
      ),
    ).toBe('u/r');
    expect(imageKeyFromPublicUrl('https://cdn.example/photo.jpg')).toBeNull();
    expect(imageKeyFromPublicUrl(null)).toBeNull();
    const storage = makeStorage(['u/r__w400']);
    await expect(
      deleteResizedVariantsForPublicUrl(
        'https://x/storage/v1/object/public/recipe-images/u/r',
        storage,
      ),
    ).resolves.toEqual(['u/r__w400']);
    await expect(
      deleteResizedVariantsForPublicUrl('https://cdn.example/x.jpg', storage),
    ).resolves.toEqual([]);
  });

  test('a key with no folder segment lists from the bucket root', async () => {
    const listedFolders: string[] = [];
    const storage = makeStorage(['r__w400']);
    storage.list = (folder: string) => {
      listedFolders.push(folder);
      return Promise.resolve(['r__w400']);
    };
    await expect(deleteResizedVariants('r', storage)).resolves.toEqual([
      'r__w400',
    ]);
    expect(listedFolders).toEqual(['']);
    expect(storage.removed).toEqual([['r__w400']]);
  });

  test('a bucket URL whose key is not a valid image key extracts to null', async () => {
    expect(
      imageKeyFromPublicUrl(
        'https://x.supabase.co/storage/v1/object/public/recipe-images/../secret',
      ),
    ).toBeNull();
  });

  test('malformed percent sequence in a bucket URL is nonfatal', async () => {
    const storage = makeStorage(['u/r__w400']);
    await expect(
      deleteResizedVariantsForPublicUrl(
        'https://x/storage/v1/object/public/recipe-images/u/%FF',
        storage,
      ),
    ).resolves.toEqual([]);
    expect(storage.removed).toEqual([]);
  });
});
