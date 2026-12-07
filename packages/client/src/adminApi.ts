import type {
  AdminDataQualityActionResult,
  AdminDataQualityImageBackfillResponse,
  AdminDataQualityResponse,
  RecipeProvenance,
} from '@eciperay/types';

import type {ApiClient} from './createApiClient.js';

const createAdminQueueApi = (client: ApiClient) => ({
  dataQuality: () =>
    client.fetch<AdminDataQualityResponse>('/admin/data-quality'),
  generateAllImages: () =>
    client.fetch<AdminDataQualityImageBackfillResponse>(
      '/admin/data-quality/generate-images',
      {method: 'POST'},
    ),
});

const createAdminRecipeApi = (client: ApiClient) => ({
  generateImage: (recipeId: string) =>
    client.fetch<AdminDataQualityActionResult>(
      `/admin/data-quality/${recipeId}/generate-image`,
      {method: 'POST'},
    ),
  runLinking: (recipeId: string) =>
    client.fetch<AdminDataQualityActionResult>(
      `/admin/data-quality/${recipeId}/link-ingredients`,
      {method: 'POST'},
    ),
  setProvenance: (recipeId: string, provenance: RecipeProvenance) =>
    client.fetch<AdminDataQualityActionResult>(
      `/admin/data-quality/${recipeId}/provenance`,
      {method: 'POST', body: JSON.stringify(provenance)},
    ),
  reword: (recipeId: string) =>
    client.fetch<AdminDataQualityActionResult>(
      `/admin/data-quality/${recipeId}/reword`,
      {method: 'POST'},
    ),
  makePublic: (recipeId: string) =>
    client.fetch<AdminDataQualityActionResult>(
      `/admin/data-quality/${recipeId}/make-public`,
      {method: 'POST'},
    ),
});

/**
 * Admin data-quality API (#831): the aggregate backfill queue across
 * all users plus the in-page mechanical fixes. Every endpoint is
 * admin-only server-side (`requireAdmin`); a non-admin caller gets a
 * 403 from the server, never data.
 */
export const createAdminApi = (client: ApiClient) => ({
  ...createAdminQueueApi(client),
  ...createAdminRecipeApi(client),
});
