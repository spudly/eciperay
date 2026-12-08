import request from 'supertest';

import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {LIST_PUBLIC_RECIPES_SITEMAP_SQL} from '../recipes/sqlConstants.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';

import {clearSitemapCache} from './sitemap.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery, serveWeb: false});
const getWebApp = lazyTestApp({query: mockQuery, serveWeb: true});

describe('attachSeoRoutes', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    clearSitemapCache();
  });

  test('GET /robots.txt allows public routes and references sitemap', async () => {
    const res = await request(getApp()).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.type).toMatch(/text\/plain/);
    expect(res.text).toContain('Allow: /recipe/');
    expect(res.text).toContain('Sitemap: https://www.eciperay.com/sitemap.xml');
  });

  test('GET /.well-known/assetlinks.json serves the Digital Asset Links JSON', async () => {
    const res = await request(getApp()).get('/.well-known/assetlinks.json');
    expect(res.status).toBe(200);
    expect(res.type).toMatch(/application\/json/);
    expect(res.body).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.eciperay',
          sha256_cert_fingerprints: [
            '05:A9:8F:18:C7:85:B3:03:5D:FE:BB:07:F2:5A:60:37:80:12:0C:7D:E8:E7:46:95:02:9B:88:87:4B:F2:2F:7C',
          ],
        },
      },
    ]);
    expect(res.text).not.toContain('<!DOCTYPE html>');
  });

  test('GET /.well-known/assetlinks.json is not swallowed by the SPA fallback', async () => {
    const res = await request(getWebApp()).get(
      '/.well-known/assetlinks.json',
    );
    expect(res.status).toBe(200);
    expect(res.type).toMatch(/application\/json/);
    expect(res.body[0].target.package_name).toBe('com.eciperay');
    expect(res.text).not.toContain('<!DOCTYPE html>');
  });

  test('GET /sitemap.xml lists canonical public recipe URLs', async () => {
    mockQuery.mockResolvedValue(
      makeQueryResult([
        {
          id: 'recipe-public-1',
          slug: 'shared-pasta',
          updated_at: '2024-01-02T12:00:00.000Z',
        },
      ]),
    );

    const res = await request(getApp()).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.type).toMatch(/xml/);
    expect(res.text).toContain(
      'https://www.eciperay.com/recipe/recipe-public-1/shared-pasta',
    );
    expect(res.text).toContain('<lastmod>2024-01-02</lastmod>');
    expect(res.headers['cache-control']).toContain('max-age=300');
    expect(mockQuery).toHaveBeenCalledWith(LIST_PUBLIC_RECIPES_SITEMAP_SQL, []);
  });

  test('GET /sitemap.xml returns 500 when the recipe query fails', async () => {
    mockQuery.mockRejectedValue(new Error('db down'));

    const res = await request(getApp()).get('/sitemap.xml');

    expect(res.status).toBe(500);
    expect(res.headers['cache-control'] ?? '').not.toContain('max-age=300');
  });

  test('GET /sitemap.xml includes the static public pages', async () => {
    mockQuery.mockResolvedValue(makeQueryResult([]));

    const res = await request(getApp()).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<loc>https://www.eciperay.com/</loc>');
    expect(res.text).toContain('<loc>https://www.eciperay.com/recipes</loc>');
    expect(res.text).toContain('<loc>https://www.eciperay.com/privacy</loc>');
    expect(res.text).toContain('<loc>https://www.eciperay.com/terms</loc>');
  });
});
