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

/**
 * Why a recipe import attempt failed (#1341), keyed on the API client's
 * typed error classification — never a raw error string or endpoint
 * path: `network_error` is the typed network failure (code
 * 'network_error' / status 0), `parse_error` a malformed body
 * (SyntaxError), `validation_error` an HTTP 400/422, `http_error` any
 * other HTTP failure status, `unknown_error` anything else.
 * `blocked_by_site` is the server's bot-challenge classification
 * (#1352): the site answered the URL fetch with a challenge page, so
 * the import never saw the recipe page at all.
 */
export type RecipeImportFailureKind =
  | 'network_error'
  | 'http_error'
  | 'parse_error'
  | 'validation_error'
  | 'unknown_error'
  | 'blocked_by_site';

export const RECIPE_IMPORT_FAILURE_KINDS = [
  'network_error',
  'http_error',
  'parse_error',
  'validation_error',
  'unknown_error',
  'blocked_by_site',
] as const satisfies readonly RecipeImportFailureKind[];

export type AnalyticsEventProperties = {
  recipe_created: {recipe_id: string; source: RecipeCreateSource};
  recipe_deleted: {recipe_id: string};
  recipe_imported: {recipe_id: string; source: RecipeImportSource};
  recipe_import_failed: {
    source: RecipeImportSource;
    failure_kind: RecipeImportFailureKind;
    /**
     * The URL the user attempted to import, present only for
     * `source: 'url'` failures (Stephen's review on PR #1342) — without
     * it a failed URL import cannot be reproduced or diagnosed from
     * analytics. It is the user's own input, never a raw error string
     * or an API endpoint path.
     */
    attempted_url?: string;
  };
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
  'recipe_import_failed',
  'import_review_opened',
  'share_intent_received',
  'share_intent_held',
  'share_intent_delivered',
  'user_feedback',
] as const satisfies readonly AnalyticsEventName[];
