import {QA_SEED_RECIPES} from './seedQaRecipes.ts';
import {
  planSeedRecipes,
  type SeedConfig,
  type SeedFetch,
  type SeedRecipe,
} from './seedQaDataset.ts';

// The QA seed API calls and orchestration (split from
// seedQaDataset.ts under #732 T12; no behavior changes).

export const signInToQaAccount = async (
  config: SeedConfig,
  fetchFn: SeedFetch,
): Promise<string> => {
  const response = await fetchFn(
    `${config.supabaseUrl}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: {
        'apikey': config.supabaseAnonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({email: config.email, password: config.password}),
    },
  );
  if (!response.ok) {
    throw new Error(`QA sign-in failed with HTTP ${response.status}.`);
  }
  const body = (await response.json()) as {access_token?: unknown};
  if (typeof body.access_token !== 'string' || body.access_token === '') {
    throw new Error('QA sign-in response did not include an access token.');
  }
  return body.access_token;
};

export const listQaRecipeTitles = async (
  config: SeedConfig,
  accessToken: string,
  fetchFn: SeedFetch,
): Promise<string[]> => {
  const response = await fetchFn(`${config.baseUrl}/api/recipes?limit=500`, {
    method: 'GET',
    headers: {Authorization: `Bearer ${accessToken}`},
  });
  if (!response.ok) {
    throw new Error(`Listing QA recipes failed with HTTP ${response.status}.`);
  }
  const body = (await response.json());
  if (!Array.isArray(body)) {
    throw new TypeError('Listing QA recipes did not return an array.');
  }
  return body.map(item => (item as {title: string}).title);
};

export const createQaRecipe = async (
  config: SeedConfig,
  accessToken: string,
  recipe: SeedRecipe,
  fetchFn: SeedFetch,
): Promise<void> => {
  const response = await fetchFn(`${config.baseUrl}/api/recipes`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(recipe),
  });
  if (!response.ok) {
    throw new Error(
      `Creating seed recipe "${recipe.title}" failed with HTTP ${response.status}.`,
    );
  }
};

export type SeedResult = {created: string[]; skipped: string[]};

export const seedQaDataset = async (
  config: SeedConfig,
  fetchFn: SeedFetch,
): Promise<SeedResult> => {
  const accessToken = await signInToQaAccount(config, fetchFn);
  const existingTitles = await listQaRecipeTitles(config, accessToken, fetchFn);
  const planned = planSeedRecipes(existingTitles);
  const plannedTitles = new Set(planned.map(seed => seed.title));
  const skipped = QA_SEED_RECIPES.filter(
    seed => !plannedTitles.has(seed.title),
  ).map(seed => seed.title);
  const created: string[] = [];
  for (const recipe of planned) {
    await createQaRecipe(config, accessToken, recipe, fetchFn);
    created.push(recipe.title);
    console.log(`Seeded "${recipe.title}".`);
  }
  for (const title of skipped) {
    console.log(`Skipped "${title}" (already exists).`);
  }
  console.log(
    `QA seed complete: ${created.length} created, ${skipped.length} skipped.`,
  );
  return {created, skipped};
};
