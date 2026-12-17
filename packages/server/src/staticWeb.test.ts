import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

import express from 'express';
import request from 'supertest';

import {
  attachWebStaticAssets,
  isWebDistAvailable,
  WEB_DIST_DIR,
} from './staticWeb.js';

const makeFixtureDist = (): string => {
  const dir = mkdtempSync(path.join(tmpdir(), 'eciperay-web-dist-'));
  writeFileSync(
    path.join(dir, 'index.html'),
    '<!DOCTYPE html><html><body>spa</body></html>',
  );
  writeFileSync(path.join(dir, 'app.js'), 'console.log("bundle");');
  mkdirSync(path.join(dir, 'assets'), {recursive: true});
  writeFileSync(path.join(dir, 'assets', 'logo.svg'), '<svg></svg>');
  writeFileSync(path.join(dir, 'assets', 'index-abc123.js'), 'console.log(1);');
  return dir;
};

describe('attachWebStaticAssets (#984 R5: assets only, no SPA fallback)', () => {
  test('serves built assets', async () => {
    const distDir = makeFixtureDist();
    const app = express();
    attachWebStaticAssets(app, distDir);

    const asset = await request(app).get('/app.js');
    expect(asset.status).toBe(200);
    expect(asset.text).toContain('bundle');

    const nested = await request(app).get('/assets/logo.svg');
    expect(nested.status).toBe(200);
  });

  test('caches hashed bundle assets immutably, other files by default', async () => {
    const distDir = makeFixtureDist();
    const app = express();
    attachWebStaticAssets(app, distDir);

    const hashed = await request(app).get('/assets/index-abc123.js');
    expect(hashed.status).toBe(200);
    expect(hashed.headers['cache-control']).toBe(
      'public, max-age=31536000, immutable',
    );

    const plain = await request(app).get('/app.js');
    expect(plain.status).toBe(200);
    expect(plain.headers['cache-control']).not.toContain('immutable');
  });

  test('does not serve the index document for any app route', async () => {
    const distDir = makeFixtureDist();
    const app = express();
    attachWebStaticAssets(app, distDir);

    for (const route of ['/', '/recipes', '/privacy/consent']) {
      const res = await request(app).get(route);
      expect(res.status).toBe(404);
      expect(res.text).not.toContain('spa');
    }
  });

  test('does not serve the index document for HEAD or non-GET requests', async () => {
    const distDir = makeFixtureDist();
    const app = express();
    attachWebStaticAssets(app, distDir);

    const head = await request(app).head('/recipes');
    expect(head.status).toBe(404);

    const post = await request(app).post('/recipes');
    expect(post.status).toBe(404);
  });

  test('isWebDistAvailable reflects whether the default dist directory exists', () => {
    expect(isWebDistAvailable()).toBe(false);
    mkdirSync(WEB_DIST_DIR, {recursive: true});
    try {
      expect(isWebDistAvailable()).toBe(true);
    } finally {
      rmSync(WEB_DIST_DIR, {recursive: true, force: true});
    }
  });
});
