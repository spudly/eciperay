import type {ApiClient} from './createApiClient.js';
import {createAccountApi} from './accountApi.js';
import {createAdminApi} from './adminApi.js';
import {createAiApi} from './aiApi.js';
import {createAuthApi} from './authApi.js';
import {createBillingApi} from './billingApi.js';
import {createCookLogsApi} from './cookLogsApi.js';
import {createDiscoveryApi} from './discoveryApi.js';
import {createCreateAiApi} from './createAiApi.js';
import {createImportApi} from './importApi.js';
import {createMealPlansApi} from './mealPlansApi.js';
import {createMealsApi} from './mealsApi.js';
import {createRecipesApi} from './recipesApi.js';
import {createTagsApi} from './tagsApi.js';
import {createTweakAiApi} from './tweakAiApi.js';
import {createVersionsApi} from './versionsApi.js';

export const createEciperayClient = (api: ApiClient) => ({
  account: createAccountApi(api),
  billing: createBillingApi(api),
  recipes: createRecipesApi(api),
  meals: createMealsApi(api),
  mealPlans: createMealPlansApi(api),
  import: createImportApi(api),
  auth: createAuthApi(api),
  tags: createTagsApi(api),
  ai: createAiApi(api),
  versions: createVersionsApi(api),
  cookLogs: createCookLogsApi(api),
  discovery: createDiscoveryApi(api),
  tweakAi: createTweakAiApi(api),
  createAi: createCreateAiApi(api),
  admin: createAdminApi(api),
});

export type EciperayClient = ReturnType<typeof createEciperayClient>;
