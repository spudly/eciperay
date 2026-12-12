import type {
  AdminDataQualityActionResult,
  AdminDataQualityImageBackfillResponse,
  AdminDataQualityResponse,
  AdminUserDeleteResult,
  AdminUserRoleResult,
  AdminUsersResponse,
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

const createAdminNutritionMatchApi = (client: ApiClient) => ({
  /**
   * Confirm one proposed USDA/OFF entry for an unconfirmed AI
   * estimate (#1051): the stored values upgrade to the entry's
   * real-source values for every recipe/meal using the ingredient.
   */
  confirmNutritionMatch: (nutritionId: string, candidateId: string) =>
    client.fetch<AdminDataQualityActionResult>(
      `/admin/data-quality/nutrition-matches/${nutritionId}/confirm`,
      {method: 'POST', body: JSON.stringify({candidateId})},
    ),
  /** Reject every proposed entry for an estimate; the estimate stands (#1051). */
  rejectNutritionMatch: (nutritionId: string) =>
    client.fetch<AdminDataQualityActionResult>(
      `/admin/data-quality/nutrition-matches/${nutritionId}/reject`,
      {method: 'POST'},
    ),
});

/**
 * Admin data-quality API (#831): the aggregate backfill queue across
 * all users plus the in-page mechanical fixes. Every endpoint is
 * admin-only server-side (`requireAdmin`); a non-admin caller gets a
 * 403 from the server, never data.
 */
const fetchAdminUsers = (
  client: ApiClient,
  params: {search?: string; page?: number; pageSize?: number} = {},
) => {
  const query = new URLSearchParams();
  if (params.search) {
    query.set('search', params.search);
  }
  if (params.page !== undefined) {
    query.set('page', String(params.page));
  }
  if (params.pageSize !== undefined) {
    query.set('pageSize', String(params.pageSize));
  }
  const suffix = query.toString();
  return client.fetch<AdminUsersResponse>(
    suffix ? `/admin/users?${suffix}` : '/admin/users',
  );
};

const createAdminUsersApi = (client: ApiClient) => ({
  users: (params: {search?: string; page?: number; pageSize?: number} = {}) =>
    fetchAdminUsers(client, params),
  setAdminRole: (userId: string, value: boolean) =>
    client.fetch<AdminUserRoleResult>(`/admin/users/${userId}/admin`, {
      method: 'POST',
      body: JSON.stringify({value}),
    }),
  setQaRole: (userId: string, value: boolean) =>
    client.fetch<AdminUserRoleResult>(`/admin/users/${userId}/internal-test`, {
      method: 'POST',
      body: JSON.stringify({value}),
    }),
  deleteUser: (
    userId: string,
    options: {confirmRealContent?: boolean} = {},
  ) =>
    client.fetch<AdminUserDeleteResult>(`/admin/users/${userId}`, {
      method: 'DELETE',
      ...(options.confirmRealContent
        ? {body: JSON.stringify({confirmRealContent: true})}
        : {}),
    }),
});

/**
 * Admin user management (#978): the user list/search/pagination
 * endpoint and the Admin / QA role toggles. Every endpoint is
 * admin-only server-side (`requireAdmin`); the server also refuses
 * an admin removing their own admin role.
 */
export const createAdminApi = (client: ApiClient) => ({
  ...createAdminQueueApi(client),
  ...createAdminRecipeApi(client),
  ...createAdminNutritionMatchApi(client),
  ...createAdminUsersApi(client),
});
