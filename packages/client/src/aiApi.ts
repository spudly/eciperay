import type {NutritionInfo} from '@eciperay/types';

import type {ApiClient} from './createApiClient.js';

type Substitution = {ingredient: string; suggestions: string[]};

type GenerateImageIngredient = {
  name: string;
  quantity?: number | null;
  unit?: string | null;
};

type GenerateImageInput = {
  title: string;
  description?: string | null;
  ingredients?: GenerateImageIngredient[];
  instructions?: string[];
};

type GenerateImageResult = {imageBase64: string; contentType: string};

type GenerateDescriptionInput = {
  title: string;
  ingredients?: string[];
  instructions?: string[];
  prepTimeMin?: number | null;
  cookTimeMin?: number | null;
  totalTimeMin?: number | null;
};

type GenerateDescriptionResult = {description: string};

const createGenerateDescription =
  (client: ApiClient) => (input: GenerateDescriptionInput) =>
    client.fetch<GenerateDescriptionResult>(
      '/recipes/ai/generate-description',
      {method: 'POST', body: JSON.stringify(input)},
    );

const createNutrition =
  (client: ApiClient) => (recipeId: string, options?: {refresh?: boolean}) => {
    const params = new URLSearchParams();
    if (options?.refresh) {
      params.set('refresh', 'true');
    }
    const query = params.toString();
    return client.fetch<NutritionInfo>(
      `/recipes/${recipeId}/ai/nutrition${query ? `?${query}` : ''}`,
    );
  };

const createSubstitutions =
  (client: ApiClient) => (recipeId: string, missing: string[]) => {
    const params = new URLSearchParams();
    for (const item of missing) {
      params.append('missing', item);
    }
    return client.fetch<Substitution[]>(
      `/recipes/${recipeId}/ai/substitutions?${params.toString()}`,
    );
  };

export type LinkIngredientsInput = {
  ingredients: {id: string; name: string}[];
  instructions: {id: string; body: string}[];
};

export type LinkIngredientsResult = {
  links: {instructionId: string; ingredientIds: string[]}[];
  unreferencedIngredientIds: string[];
  /**
   * `matcher-only` when the AI layer failed and the proposal is the
   * deterministic text-matching seed alone (#1077); `notice` then
   * explains the degradation for display.
   */
  source?: 'ai' | 'matcher-only';
  notice?: string;
  /**
   * Collective references the pass resolved (#1081 tranche 2):
   * term + the ingredient IDs it expanded to, per step. Absent on
   * matcher-only proposals.
   */
  resolvedCollectives?: {
    instructionId: string;
    term: string;
    ingredientIds: string[];
  }[];
  /**
   * Proposed rewritten step texts (#1081 final tranche): for each
   * step whose collective was resolved, the text naming the
   * ingredients explicitly. Proposal only — the editor applies it
   * to form state when the author accepts the linking proposal.
   * Absent on matcher-only proposals and for `original` recipes.
   */
  rewordedSteps?: {
    instructionId: string;
    text: string;
  }[];
};

export const createAiApi = (client: ApiClient) => ({
  nutrition: createNutrition(client),
  substitutions: createSubstitutions(client),
  generateImage: (input: GenerateImageInput) =>
    client.fetch<GenerateImageResult>('/recipes/ai/generate-image', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  generateDescription: createGenerateDescription(client),
  /**
   * AI ingredient-linking proposal (#643 tranche 2b endpoint, editor
   * use in tranche 2c): returns the proposed per-step ingredient IDs
   * for the version being edited. A proposal only — the editor
   * applies it to form state and it persists on the normal save.
   */
  linkIngredients: (recipeId: string, input: LinkIngredientsInput) =>
    client.fetch<LinkIngredientsResult>(
      `/recipes/${recipeId}/ai/link-ingredients`,
      {method: 'POST', body: JSON.stringify(input)},
    ),
});
