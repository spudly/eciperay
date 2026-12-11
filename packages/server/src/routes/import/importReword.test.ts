import nock from 'nock';
import request from 'supertest';

import {makeRecipeDetail} from '../../test/fixtures/recipe.js';
import {makeRecipeDetailRow} from '../../test/fixtures/recipeRow.js';
import {makeQueryResult} from '../../test/fixtures/queryResult.js';
import {createMockQuery} from '../../test/mockQuery.js';
import {
  anthropicCreateSpy,
  nockAnthropicMessage,
} from '../../test/mockNockAnthropic.js';
import {nockSupabaseGetUser} from '../../test/mockNockSupabase.js';
import {lazyTestApp} from '../../test/lazyTestApp.js';
import {mockBillingMetered, mockBillingPlan} from '../../test/mockBilling.js';
import {responseBody} from '../../test/responseBody.js';
import {
  IMPORT_REWORD_CHANGE_SUMMARY,
  IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
  ADMIN_REWORD_CHANGE_SUMMARY,
} from '../../lib/rewordRecipe.js';
import {toDataQualityItem} from '../admin/shared.js';

const mockQuery = createMockQuery();
const getApp = lazyTestApp({query: mockQuery});

const rewordedJson = (title: string, body: string) =>
  JSON.stringify({
    title,
    description: 'Freshly worded description of the dish.',
    servings: 4,
    prepTimeMin: null,
    cookTimeMin: null,
    totalTimeMin: null,
    ingredients: [
      {
        sortOrder: 0,
        name: 'pasta',
        quantity: 200,
        unit: 'g',
        notes: null,
        isOptional: false,
      },
    ],
    instructions: [{stepNumber: 1, body}],
  });

const provenanceParams = () => {
  const call = mockQuery.mock.calls.find(args =>
    args[0].includes('set provenance_source'),
  );
  return call?.[1] as unknown[] | undefined;
};

const versionInsertParams = () => {
  const call = mockQuery.mock.calls.find(args =>
    args[0].includes('insert into recipe_versions'),
  );
  return call?.[1] as unknown[] | undefined;
};

const dbCallsJson = () => JSON.stringify(mockQuery.mock.calls);

describe('import-time rewording (#970)', () => {
  describe('URL import', () => {
    const SCHEMA_ORG_HTML = `<html><head>
<script type="application/ld+json">
{"@type":"Recipe","name":"Pasta","recipeYield":"4",
"recipeIngredient":["200g pasta"],
"recipeInstructions":[{"text":"Boil water"}]}
</script></head></html>`;

    const mockUrlSaveFlow = () => {
      mockBillingPlan(mockQuery, 'plus');
      mockQuery
        .mockResolvedValueOnce(makeQueryResult([]))
        .mockResolvedValueOnce(makeQueryResult([]))
        .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
        .mockImplementation((async (sql, params) =>
          sql.startsWith('select id from ingredients')
            ? makeQueryResult(
                ((params?.[1] ?? []) as string[]).map(id => ({id}))
              )
            : makeQueryResult([makeRecipeDetailRow({title: 'Pasta'})])) as typeof mockQuery);
    };

    test('stores the reworded recipe and lands public on reword success', async () => {
      nockSupabaseGetUser('user-uuid-1');
      nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
      nockAnthropicMessage(rewordedJson('Pasta', 'Bring salted water to a rolling boil'));
      mockUrlSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer valid-token')
        .send({url: 'https://recipe.example.com/'});
      expect(res.status).toBe(201);
      expect(responseBody(res).title).toBe('Pasta');
      // Reworded instructions are what gets saved; the verbatim
      // source step never reaches a DB call.
      expect(dbCallsJson()).toContain('Bring salted water to a rolling boil');
      expect(dbCallsJson()).not.toContain('Boil water');
      // Provenance unchanged, public-by-default (#609) applies. The
      // trailing param is the owner id (#969): the provenance update's
      // $6 forces internal/test-owned recipes private in SQL.
      expect(provenanceParams()).toEqual([
        'recipe-uuid-1',
        'import_url',
        'https://recipe.example.com/',
        null,
        'public',
        'user-uuid-1',
      ]);
      expect(versionInsertParams()?.[12]).toBe(IMPORT_REWORD_CHANGE_SUMMARY);
    });

    test('lands private and queue-flagged when the reword fails', async () => {
      nockSupabaseGetUser('user-uuid-1');
      nock('https://recipe.example.com').get('/').reply(200, SCHEMA_ORG_HTML);
      anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));
      mockUrlSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/url')
        .set('Authorization', 'Bearer valid-token')
        .send({url: 'https://recipe.example.com/'});
      expect(res.status).toBe(201);
      expect(provenanceParams()?.[4]).toBe('private');
      expect(versionInsertParams()?.[12]).toBe(
        IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
      );
    });
  });

  describe('image import', () => {
    const IMAGE_RECIPE_JSON = JSON.stringify({
      title: 'Scanned Cake',
      description: null,
      servings: 8,
      prepTimeMin: null,
      cookTimeMin: null,
      totalTimeMin: null,
      sourceUrl: null,
      ingredients: [
        {sortOrder: 0, name: 'flour', quantity: 2, unit: 'cups', notes: null, isOptional: false},
      ],
      instructions: [{stepNumber: 1, body: 'Mix'}],
    });
    const IMAGE_REWORDED_JSON = JSON.stringify({
      title: 'Scanned Cake',
      description: 'A tender cake, freshly described.',
      servings: 8,
      prepTimeMin: null,
      cookTimeMin: null,
      totalTimeMin: null,
      ingredients: [
        {sortOrder: 0, name: 'flour', quantity: 2, unit: 'cups', notes: null, isOptional: false},
      ],
      instructions: [{stepNumber: 1, body: 'Stir everything together until combined'}],
    });

    const mockImageSaveFlow = () => {
      mockBillingMetered(mockQuery, 'plus');
      mockQuery
        .mockResolvedValueOnce(makeQueryResult([]))
        .mockResolvedValueOnce(makeQueryResult([]))
        .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
        .mockImplementation((async (sql, params) =>
          sql.startsWith('select id from ingredients')
            ? makeQueryResult(
                ((params?.[1] ?? []) as string[]).map(id => ({id}))
              )
            : makeQueryResult([makeRecipeDetailRow({title: 'Scanned Cake'})])) as typeof mockQuery);
    };

    test('stores the reworded recipe and lands public on reword success', async () => {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(IMAGE_RECIPE_JSON);
      nockAnthropicMessage(IMAGE_REWORDED_JSON);
      // The #609 description-clean pass runs on the reworded description.
      nockAnthropicMessage('A tender cake, freshly described.');
      mockImageSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/image')
        .set('Authorization', 'Bearer valid-token')
        .send({imageBase64: 'base64encodedimage=='});
      expect(res.status).toBe(201);
      expect(dbCallsJson()).toContain('Stir everything together until combined');
      expect(provenanceParams()?.[1]).toBe('import_cookbook_photo');
      expect(provenanceParams()?.[4]).toBe('public');
      expect(versionInsertParams()?.[12]).toBe(IMPORT_REWORD_CHANGE_SUMMARY);
    });

    test('lands private and queue-flagged when the reword fails', async () => {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(IMAGE_RECIPE_JSON);
      anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));
      mockImageSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/image')
        .set('Authorization', 'Bearer valid-token')
        .send({imageBase64: 'base64encodedimage=='});
      expect(res.status).toBe(201);
      expect(provenanceParams()?.[4]).toBe('private');
      expect(versionInsertParams()?.[12]).toBe(
        IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
      );
    });
  });

  describe('text import', () => {
    const TEXT_RECIPE_JSON = JSON.stringify({
      title: 'Pasted Pasta',
      description: 'A quick pasta dish.',
      servings: 4,
      prepTimeMin: null,
      cookTimeMin: null,
      totalTimeMin: null,
      sourceUrl: null,
      ingredients: [
        {sortOrder: 0, name: 'pasta', quantity: 200, unit: 'g', notes: null, isOptional: false},
      ],
      instructions: [{stepNumber: 1, body: 'Boil pasta'}],
    });

    const mockTextSaveFlow = () => {
      mockBillingMetered(mockQuery, 'plus');
      mockQuery
        .mockResolvedValueOnce(makeQueryResult([]))
        .mockResolvedValueOnce(makeQueryResult([]))
        .mockResolvedValueOnce(makeQueryResult([{id: 'recipe-uuid-1'}]))
        .mockImplementation((async (sql, params) =>
          sql.startsWith('select id from ingredients')
            ? makeQueryResult(
                ((params?.[1] ?? []) as string[]).map(id => ({id}))
              )
            : makeQueryResult([makeRecipeDetailRow({title: 'Pasted Pasta'})])) as typeof mockQuery);
    };

    test('stores the reworded recipe and lands public on reword success', async () => {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(TEXT_RECIPE_JSON);
      nockAnthropicMessage(rewordedJson('Pasted Pasta', 'Cook the pasta in boiling water until tender'));
      // The #609 description-clean pass runs on the reworded description.
      nockAnthropicMessage('Freshly worded description of the dish.');
      mockTextSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});
      expect(res.status).toBe(201);
      expect(dbCallsJson()).toContain('Cook the pasta in boiling water until tender');
      expect(provenanceParams()?.[1]).toBe('import_text');
      expect(provenanceParams()?.[4]).toBe('public');
      expect(versionInsertParams()?.[12]).toBe(IMPORT_REWORD_CHANGE_SUMMARY);
    });

    test('lands private and queue-flagged when the reword fails', async () => {
      nockSupabaseGetUser('user-uuid-1');
      nockAnthropicMessage(TEXT_RECIPE_JSON);
      anthropicCreateSpy.mockRejectedValueOnce(new Error('AI down'));
      mockTextSaveFlow();
      const res = await request(getApp())
        .post('/api/recipes/import/text')
        .set('Authorization', 'Bearer valid-token')
        .send({text: 'Pasta\n\nIngredients:\n200g pasta\n\nBoil pasta.'});
      expect(res.status).toBe(201);
      expect(provenanceParams()?.[4]).toBe('private');
      expect(versionInsertParams()?.[12]).toBe(
        IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
      );
    });
  });

  describe('data quality queue coherence', () => {
    const cleanDetail = (overrides: Parameters<typeof makeRecipeDetail>[0]) =>
      makeRecipeDetail({
        imageUrl: 'https://example.com/image.jpg',
        provenance: {source: 'import_url', detail: 'https://recipe.example.com/'},
        ingredients: [],
        instructions: [],
        ...overrides,
      });

    test('a failed import reword is flagged needs-reword and can be reworded', () => {
      const item = toDataQualityItem(
        cleanDetail({
          visibility: 'private',
          activeVersionChangeSummary: IMPORT_REWORD_FAILED_CHANGE_SUMMARY,
        }),
        {ownerId: 'user-uuid-1', ownerEmail: 'owner@example.com'},
      );
      expect(item?.issues).toContain('needs-reword');
      expect(item?.canReword).toBe(true);
    });

    test('a recipe reworded at import is not queued for a redundant reword', () => {
      const item = toDataQualityItem(
        cleanDetail({
          visibility: 'public',
          activeVersionChangeSummary: IMPORT_REWORD_CHANGE_SUMMARY,
        }),
        {ownerId: 'user-uuid-1', ownerEmail: 'owner@example.com'},
      );
      expect(item).toBeNull();
    });

    test('a recipe reworded by the admin action is not offered another reword', () => {
      const item = toDataQualityItem(
        cleanDetail({
          visibility: 'private',
          imageUrl: null,
          activeVersionChangeSummary: ADMIN_REWORD_CHANGE_SUMMARY,
        }),
        {ownerId: 'user-uuid-1', ownerEmail: 'owner@example.com'},
      );
      expect(item?.issues).not.toContain('needs-reword');
      expect(item?.canReword).toBe(false);
    });
  });
});
