import {jest} from '@jest/globals';
import express from 'express';
import request from 'supertest';

import type {ImageStorage} from '../../lib/imageResizer.js';
import {responseBody} from '../../test/responseBody.js';

import {createImageResizerRouter} from './router.js';

const original = {buffer: Buffer.from('original-bytes'), contentType: 'image/jpeg'};
const resized = {buffer: Buffer.from('resized-bytes'), contentType: 'image/jpeg'};

const makeStorage = (overrides: Partial<ImageStorage> = {}): ImageStorage => ({
  download: key =>
    Promise.resolve(key.endsWith('__w400.webp') ? null : original),
  upload: () => Promise.resolve(),
  list: () => Promise.resolve([]),
  remove: () => Promise.resolve(),
  ...overrides,
});

const makeApp = (storage: ImageStorage, resize = () => Promise.resolve(resized)) =>
  express().use('/api/images', createImageResizerRouter({storage, resize}));

describe('GET /api/images/resize', () => {
  test('cache hit serves variant without resizing or uploading', async () => {
    const resize = jest.fn(() => Promise.resolve(resized));
    const upload = jest.fn(() => Promise.resolve());
    const storage = makeStorage({
      download: key =>
        Promise.resolve(key.endsWith('__w400.webp')
          ? {buffer: Buffer.from('cached'), contentType: 'image/png'}
          : original),
      upload,
    });
    const res = await request(makeApp(storage, resize)).get(
      '/api/images/resize?path=user-1/recipe-1&w=400',
    );
    expect(res.status).toBe(200);
    expect(responseBody(res).toString()).toBe('cached');
    expect(res.headers['cache-control']).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(resize).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  test('cache miss resizes, streams, and uploads variant', async () => {
    const upload = jest.fn(() => Promise.resolve());
    const storage = makeStorage({upload});
    const res = await request(makeApp(storage)).get(
      '/api/images/resize?path=user-1/recipe-1&w=400',
    );
    expect(res.status).toBe(200);
    expect(responseBody(res).toString()).toBe('resized-bytes');
    expect(res.headers['cache-control']).toContain('immutable');
    // The response is sent before the cache upload, so wait a tick for it.
    await new Promise(resolve => { setImmediate(resolve); });
    expect(upload).toHaveBeenCalledWith(
      'user-1/recipe-1__w400.webp',
      resized.buffer,
      'image/jpeg',
    );
  });

  test('response is delivered before a deferred cache upload resolves', async () => {
    let releaseUpload: () => void = () => { /* Replaced by the deferred upload's resolver below. */ };
    const uploadPromise = new Promise<void>(resolve => {
      releaseUpload = resolve;
    });
    const upload = jest.fn(() => uploadPromise);
    const storage = makeStorage({upload});
    // If the handler awaited the upload before sending, this request could
    // only complete after releaseUpload() — it must complete while the
    // upload is still pending.
    const res = await request(makeApp(storage)).get(
      '/api/images/resize?path=user-1/recipe-1&w=400',
    );
    expect(res.status).toBe(200);
    expect(responseBody(res).toString()).toBe('resized-bytes');
    await new Promise(resolve => { setImmediate(resolve); });
    expect(upload).toHaveBeenCalled();
    releaseUpload();
    await new Promise(resolve => { setImmediate(resolve); });
  });

  test('replacement during resize prevents stale variant publication', async () => {
    const upload = jest.fn(() => Promise.resolve());
    let current = original;
    const storage = makeStorage({
      download: key =>
        Promise.resolve(key.endsWith('__w400.webp') ? null : current),
      upload,
    });
    const resize = () => {
      // The image is replaced (and its variants invalidated) mid-resize.
      current = {buffer: Buffer.from('replacement-bytes'), contentType: 'image/jpeg'};
      return Promise.resolve(resized);
    };
    const res = await request(makeApp(storage, resize)).get(
      '/api/images/resize?path=user-1/recipe-1&w=400',
    );
    expect(res.status).toBe(200);
    await new Promise(resolve => { setImmediate(resolve); });
    expect(upload).not.toHaveBeenCalled();
  });

  test('a failed original re-check skips the variant cache upload', async () => {
    const upload = jest.fn(() => Promise.resolve());
    let originalDownloads = 0;
    const storage = makeStorage({
      download: key => {
        if (key.endsWith('__w400.webp')) {
          return Promise.resolve(null);
        }
        originalDownloads += 1;
        if (originalDownloads > 1) {
          return Promise.reject(new Error('re-check download failed'));
        }
        return Promise.resolve(original);
      },
      upload,
    });
    const res = await request(makeApp(storage)).get(
      '/api/images/resize?path=user-1/recipe-1&w=400',
    );
    expect(res.status).toBe(200);
    expect(responseBody(res).toString()).toBe('resized-bytes');
    await new Promise(resolve => {
      setImmediate(resolve);
    });
    expect(upload).not.toHaveBeenCalled();
  });

  test('invalid w is rejected', async () => {
    for (const w of ['0', '15', '1601', 'abc', '10.5', '']) {
      const res = await request(makeApp(makeStorage())).get(
        `/api/images/resize?path=user-1/recipe-1&w=${w}`,
      );
      expect(res.status).toBe(400);
    }
    const missing = await request(makeApp(makeStorage())).get(
      '/api/images/resize?path=user-1/recipe-1',
    );
    expect(missing.status).toBe(400);
  });

  test('invalid path is rejected', async () => {
    const res = await request(makeApp(makeStorage())).get(
      '/api/images/resize?path=../secret&w=400',
    );
    expect(res.status).toBe(400);
  });

  test('resize failure falls back to original bytes', async () => {
    const storage = makeStorage();
    const resize = () => {
      return Promise.reject( new Error('sharp failed'));
    };
    const res = await request(makeApp(storage, resize)).get(
      '/api/images/resize?path=user-1/recipe-1&w=400',
    );
    expect(res.status).toBe(200);
    expect(responseBody(res).toString()).toBe('original-bytes');
    expect(res.headers['cache-control']).toContain('immutable');
  });

  test('upload failure on miss is not fatal', async () => {
    const storage = makeStorage({
      upload: () => {
        return Promise.reject( new Error('upload failed'));
      },
    });
    const res = await request(makeApp(storage)).get(
      '/api/images/resize?path=user-1/recipe-1&w=400',
    );
    expect(res.status).toBe(200);
    expect(responseBody(res).toString()).toBe('resized-bytes');
  });

  test('missing original returns 404', async () => {
    const storage = makeStorage({download: () => Promise.resolve(null)});
    const res = await request(makeApp(storage)).get(
      '/api/images/resize?path=user-1/nope&w=400',
    );
    expect(res.status).toBe(404);
  });

  test('download failure of original returns 404, variant download failure still resizes', async () => {
    const throwing = makeStorage({
      download: key => {
        if (key.endsWith('__w400.webp')) return Promise.reject( new Error('cache down'));
        return Promise.resolve(original);
      },
    });
    const res = await request(makeApp(throwing)).get(
      '/api/images/resize?path=user-1/recipe-1&w=400',
    );
    expect(res.status).toBe(200);
    expect(responseBody(res).toString()).toBe('resized-bytes');

    const failing = makeStorage({
      download: () => {
        return Promise.reject( new Error('storage down'));
      },
    });
    const res2 = await request(makeApp(failing)).get(
      '/api/images/resize?path=user-1/recipe-1&w=400',
    );
    // variant throw is swallowed, original throw -> null -> 404
    expect(res2.status).toBe(404);
  });
});
