import type {
  CreateRecipeResult,
  PublicRecipeDiscoveryItem,
  PublicRecipeResponse,
  RecipeComment,
  RecipeCommentInput,
  RecipeDetail,
  RecipeExportBundle,
  RecipeProvenance,
  RecipeInput,
  RecipeRatingInput,
  RecipeRatingSummary,
  RecipeSharingUpdateInput,
  RecipeSharingUpdateResult,
} from '@eciperay/types';

import type {ApiClient} from './createApiClient.js';
import {fetchAllRecipePages} from './fetchAllRecipePages.js';
import {
  buildListUrl,
  buildPublicRecipesUrl,
  buildSharedWithMeUrl,
  type PublicRecipeDiscoveryParams,
  type RecipeListParams,
} from './recipesListUrl.js';

export type {
  PublicRecipeDiscoveryParams,
  RecipeListParams,
} from './recipesListUrl.js';

type PublicRecipeRequest = {slug?: string; shareToken?: string};

const buildPublicRecipePath = (
  id: string,
  {slug, shareToken}: PublicRecipeRequest = {},
): string => {
  const slugSegment = slug ? `/${encodeURIComponent(slug)}` : '';
  const query = shareToken ? `?t=${encodeURIComponent(shareToken)}` : '';
  return `/public/recipes/${id}${slugSegment}${query}`;
};

const createRecipeReadApi = (client: ApiClient) => ({
  list: (params?: RecipeListParams, signal?: AbortSignal) =>
    signal
      ? client.fetch<RecipeDetail[]>(buildListUrl(params), {signal})
      : client.fetch<RecipeDetail[]>(buildListUrl(params)),
  listSharedWithMe: (params?: RecipeListParams) =>
    client.fetch<RecipeDetail[]>(buildSharedWithMeUrl(params)),
  // Distinct ingredient names across the viewer's own + shared +
  // saved recipes (#794 tranche 3): the By-ingredient browse mode's
  // picker data source. Selecting a name applies the existing
  // `ingredient` list filter.
  listIngredientNames: () =>
    client.fetch<string[]>('/recipes/ingredient-names'),
  listAll: () => fetchAllRecipePages(client),
  get: (id: string, opts?: {shareToken?: string}) =>
    client.fetch<RecipeDetail & RecipeRatingSummary>(
      opts?.shareToken
        ? `/recipes/${id}?t=${encodeURIComponent(opts.shareToken)}`
        : `/recipes/${id}`,
    ),
  getPublic: (id: string, opts?: PublicRecipeRequest) =>
    client.fetch<PublicRecipeResponse>(buildPublicRecipePath(id, opts)),
  listPublic: (params?: PublicRecipeDiscoveryParams) =>
    client.fetch<PublicRecipeDiscoveryItem[]>(buildPublicRecipesUrl(params)),
});

const createRecipeWriteApi = (client: ApiClient) => ({
  create: (input: RecipeInput) =>
    client.fetch<RecipeDetail & CreateRecipeResult>('/recipes', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  put: (id: string, input: RecipeInput) =>
    client.fetch<RecipeDetail>(`/recipes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  patchSharing: (id: string, input: RecipeSharingUpdateInput) =>
    client.fetch<RecipeSharingUpdateResult>(`/recipes/${id}/sharing`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  rotateShareToken: (id: string) =>
    client.fetch<RecipeSharingUpdateResult>(
      `/recipes/${id}/sharing/rotate-token`,
      {method: 'POST'},
    ),
  getShareLink: (id: string) =>
    client.fetch<RecipeSharingUpdateResult>(
      `/recipes/${id}/sharing/share-link`,
      {method: 'POST'},
    ),
});

const createRecipeManageApi = (client: ApiClient) => ({
  delete: (id: string) =>
    client.fetch<undefined>(`/recipes/${id}`, {method: 'DELETE'}),
  exportRecipes: (recipeIds: string[]) =>
    client.fetch<RecipeExportBundle>('/recipes/export', {
      method: 'POST',
      body: JSON.stringify({recipeIds}),
    }),
  acceptImport: (id: string) =>
    client.fetch<RecipeDetail>(`/recipes/${id}/import/accept`, {
      method: 'POST',
    }),
  patchProvenance: (id: string, provenance: RecipeProvenance) =>
    client.fetch<RecipeDetail>(`/recipes/${id}/provenance`, {
      method: 'PATCH',
      body: JSON.stringify(provenance),
    }),
  clone: (id: string, opts?: {shareToken?: string}) =>
    client.fetch<RecipeDetail & CreateRecipeResult>(`/recipes/${id}/clone`, {
      method: 'POST',
      body: JSON.stringify(opts ?? {}),
    }),
});

const createRecipeRatingApi = (client: ApiClient) => ({
  putRating: (id: string, input: RecipeRatingInput) =>
    client.fetch<RecipeDetail & RecipeRatingSummary>(`/recipes/${id}/rating`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  deleteRating: (id: string) =>
    client.fetch<RecipeDetail & RecipeRatingSummary>(`/recipes/${id}/rating`, {
      method: 'DELETE',
    }),
});

const createRecipeCommentApi = (client: ApiClient) => ({
  listComments: (id: string) =>
    client.fetch<RecipeComment[]>(`/recipes/${id}/comments`),
  createComment: (id: string, input: RecipeCommentInput) =>
    client.fetch<RecipeComment>(`/recipes/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateComment: (id: string, commentId: string, input: RecipeCommentInput) =>
    client.fetch<RecipeComment>(`/recipes/${id}/comments/${commentId}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  deleteComment: (id: string, commentId: string) =>
    client.fetch<undefined>(`/recipes/${id}/comments/${commentId}`, {
      method: 'DELETE',
    }),
  listPublicComments: (id: string, opts?: {shareToken?: string}) => {
    const query = opts?.shareToken
      ? `?t=${encodeURIComponent(opts.shareToken)}`
      : '';
    return client.fetch<RecipeComment[]>(
      `/public/recipes/${id}/comments${query}`,
    );
  },
});

export const createRecipesApi = (client: ApiClient) => ({
  ...createRecipeReadApi(client),
  ...createRecipeWriteApi(client),
  ...createRecipeManageApi(client),
  ...createRecipeRatingApi(client),
  ...createRecipeCommentApi(client),
});
