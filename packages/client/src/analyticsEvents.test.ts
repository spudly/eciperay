import {
  ANALYTICS_EVENT_NAMES,
  RECIPE_CREATE_SOURCES,
  RECIPE_IMPORT_SOURCES,
  type AnalyticsEventProperties,
} from './analyticsEvents.js';

describe('analyticsEvents', () => {
  test('defines recipe lifecycle event names', () => {
    expect(ANALYTICS_EVENT_NAMES).toEqual([
      'recipe_created',
      'recipe_deleted',
      'recipe_imported',
      'import_review_opened',
      'share_intent_received',
      'share_intent_held',
      'share_intent_delivered',
      'user_feedback',
    ]);
  });

  test('defines recipe source constants', () => {
    expect(RECIPE_IMPORT_SOURCES).toEqual([
      'url',
      'image',
      'text',
      'bulk',
      'ai',
    ]);
    expect(RECIPE_CREATE_SOURCES).toEqual([
      'manual',
      'url',
      'image',
      'text',
      'bulk',
      'ai',
    ]);
  });

  test('accepts typed event payloads', () => {
    const payloads: AnalyticsEventProperties = {
      recipe_created: {recipe_id: 'recipe-1', source: 'manual'},
      recipe_deleted: {recipe_id: 'recipe-1'},
      recipe_imported: {recipe_id: 'recipe-1', source: 'url'},
      import_review_opened: {recipe_id: 'recipe-1'},
      share_intent_received: {
        kind: 'url',
        has_text: true,
        has_web_url: true,
        file_count: 0,
        signed_in: true,
      },
      share_intent_held: {kind: 'url', reason: 'signed_out'},
      share_intent_delivered: {kind: 'url', attempts: 2},
      user_feedback: {
        message: 'Something broke',
        is_bug: true,
        route: '/recipes',
      },
    };
    expect(payloads.recipe_created.source).toBe('manual');
  });
});
