export type AnalyticsPlatform = 'web' | 'ios' | 'android';

export type RecipeImportSource = 'url' | 'image' | 'text' | 'bulk' | 'ai';

export const RECIPE_IMPORT_SOURCES = [
  'url',
  'image',
  'text',
  'bulk',
  'ai',
] as const satisfies readonly RecipeImportSource[];

export type RecipeCreateSource = 'manual' | RecipeImportSource;

export const RECIPE_CREATE_SOURCES = [
  'manual',
  ...RECIPE_IMPORT_SOURCES,
] as const satisfies readonly RecipeCreateSource[];

export type AnalyticsEventProperties = {
  recipe_created: {recipe_id: string; source: RecipeCreateSource};
  recipe_deleted: {recipe_id: string};
  recipe_imported: {recipe_id: string; source: RecipeImportSource};
  import_review_opened: {recipe_id: string};
  share_intent_received: {
    kind: 'image' | 'url' | 'text' | 'none';
    has_text: boolean;
    has_web_url: boolean;
    file_count: number;
    signed_in: boolean;
  };
  share_intent_held: {
    kind: 'image' | 'url' | 'text' | 'none';
    reason: 'signed_out' | 'navigation_not_ready';
  };
  share_intent_delivered: {
    kind: 'image' | 'url' | 'text' | 'none';
    attempts?: number;
  };
  user_feedback: {
    message: string;
    is_bug: boolean;
    route?: string;
    reply_email?: string;
    user_id?: string;
    app_version?: string;
    session_id?: string;
    replay_url?: string;
  };
};

export type AnalyticsEventName = keyof AnalyticsEventProperties;

export const ANALYTICS_EVENT_NAMES = [
  'recipe_created',
  'recipe_deleted',
  'recipe_imported',
  'import_review_opened',
  'share_intent_received',
  'share_intent_held',
  'share_intent_delivered',
  'user_feedback',
] as const satisfies readonly AnalyticsEventName[];
