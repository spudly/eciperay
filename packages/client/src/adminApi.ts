import type {
  AdminDataQualityActionResult,
  AdminDataQualityImageBackfillResponse,
  AdminDataQualityResponse,
  RecipeProvenance,
} from '@eciperay/types';

import type {ApiClient} from './createApiClient.js';

const postDataQualityAction = (
  client: ApiClient,
  recipeId: string,
  action: string,
  body?: string,
): Promise<AdminDataQualityActionResult> =>
  client.fetch<AdminDataQualityActionResult>(
    `/admin/data-quality/${recipeId}/${action}`,
    {method: 'POST', ...(body ? {body} : {})},
  );

/**
 * Admin data-quality API (#831): the aggregate backfill queue across
 * all users plus the in-page mechanical fixes. Every endpoint is
 * admin-only server-side (`requireAdmin`); a non-admin caller gets a
 * 403 from the server, never data.
 */
export const createAdminApi = (client: ApiClient) => ({
  dataQuality: () =>
    client.fetch<AdminDataQualityResponse>('/admin/data-quality'),
  generateImage: (recipeId: string) =>
    postDataQualityAction(client, recipeId, 'generate-image'),
  generateAllImages: () =>
    client.fetch<AdminDataQualityImageBackfillResponse>(
      '/admin/data-quality/generate-images',
      {method: 'POST'},
    ),
  runLinking: (recipeId: string) =>
    postDataQualityAction(client, recipeId, 'link-ingredients'),
  setProvenance: (recipeId: string, provenance: RecipeProvenance) =>
    postDataQualityAction(
      client,
      recipeId,
      'provenance',
      JSON.stringify(provenance),
    ),
  reword: (recipeId: string) => postDataQualityAction(client, recipeId, 'reword'),
  makePublic: (recipeId: string) =>
    postDataQualityAction(client, recipeId, 'make-public'),
});
