import {fileURLToPath} from 'node:url';

import {QA_SEED_RECIPES} from './seedQaRecipes.ts';
import {seedQaDataset} from './seedQaApi.ts';

export {QA_SEED_RECIPES} from './seedQaRecipes.ts';
export {
  type SeedResult,
  createQaRecipe,
  listQaRecipeTitles,
  seedQaDataset,
  signInToQaAccount,
} from './seedQaApi.ts';

// Seed pass for the QA dataset (issue #234): starter content for the
// dedicated QA account, created through the app's own API so the dataset
// holds real, app-shaped data for QA sweeps and manual test runs.
//
// The seed runs ONLY against a preview target — the persistent preview
// (eciperay-next) or a PR review app — and signs in as the QA account, so
// both the base URL and the credentials arrive via the environment:
//
//   QA_BASE_URL            e.g. https://eciperay-next.fly.dev
//   QA_SUPABASE_URL        the QA dataset's Supabase URL (the
//                          PREVIEW_SUPABASE_URL secret value)
//   QA_SUPABASE_ANON_KEY   the QA dataset's anon key (the
//                          PREVIEW_VITE_SUPABASE_ANON_KEY secret value)
//   QA_EMAIL / QA_PASSWORD the QA account's credentials
//
// Production hosts are refused outright (see assertQaTarget): this script
// must never write seed data into production. The run is idempotent —
// recipes whose titles already exist in the account are skipped — so it is
// safe to re-run after the account gains content. See docs/qa-seed.md.

export type SeedIngredient = {
  sortOrder: number;
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  isOptional: boolean;
};

export type SeedInstruction = {stepNumber: number; body: string};

export type SeedRecipe = {
  title: string;
  description: string;
  servings: number;
  prepTimeMin: number;
  cookTimeMin: number;
  ingredients: SeedIngredient[];
  instructions: SeedInstruction[];
  tagIds: string[];
};

export type SeedConfig = {
  baseUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  email: string;
  password: string;
};

export type SeedFetchResponse = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

export type SeedFetch = (
  url: string,
  init: {method: string; headers: Record<string, string>; body?: string},
) => Promise<SeedFetchResponse>;

const PRODUCTION_HOSTS: ReadonlySet<string> = new Set([
  'www.eciperay.com',
  'eciperay.com',
  // The production Fly app's own hostname: the preview apps are also
  // *.fly.dev, so the production app must be refused by name.
  'eciperay.fly.dev',
]);

// The seed may only ever write to a preview target: a *.fly.dev preview
// app (the persistent preview or a PR review app) or a local dev server.
// Anything else — above all production — is refused before any request.
export const assertQaTarget = (baseUrl: string): void => {
  const url = new URL(baseUrl);
  const host = url.hostname;
  if (PRODUCTION_HOSTS.has(host)) {
    throw new Error(
      `Refusing to seed ${host}: that is a production host. Point QA_BASE_URL at the preview environment.`,
    );
  }
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const isPreviewApp = host.endsWith('.fly.dev');
  if (!isLocal && !isPreviewApp) {
    throw new Error(
      `Refusing to seed ${host}: QA_BASE_URL must be a Fly preview app (*.fly.dev) or localhost.`,
    );
  }
  if (!isLocal && url.protocol !== 'https:') {
    throw new Error(`Refusing to seed ${host} over ${url.protocol}`);
  }
};

const REQUIRED_ENV = [
  'QA_BASE_URL',
  'QA_SUPABASE_URL',
  'QA_SUPABASE_ANON_KEY',
  'QA_EMAIL',
  'QA_PASSWORD',
] as const;

export const readSeedConfig = (
  env: Record<string, string | undefined>,
): SeedConfig => {
  const missing = REQUIRED_ENV.filter(name => !env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }
  // The missing check above guarantees every REQUIRED_ENV entry is set.
  const required = (name: string): string => env[name] as string;
  const baseUrl = required('QA_BASE_URL').replace(/\/+$/u, '');
  assertQaTarget(baseUrl);
  return {
    baseUrl,
    supabaseUrl: required('QA_SUPABASE_URL').replace(/\/+$/u, ''),
    supabaseAnonKey: required('QA_SUPABASE_ANON_KEY'),
    email: required('QA_EMAIL'),
    password: required('QA_PASSWORD'),
  };
};

export const planSeedRecipes = (
  existingTitles: readonly string[],
  seeds: readonly SeedRecipe[] = QA_SEED_RECIPES,
): SeedRecipe[] => {
  const existing = new Set(existingTitles);
  return seeds.filter(seed => !existing.has(seed.title));
};


export const isDirectRun = (
  argv: string[] = process.argv,
  modulePath: string = fileURLToPath(import.meta.url),
): boolean => {
  const entry = argv[1];
  if (!entry) {
    return false;
  }
  return modulePath === entry;
};

export const runSeedQaDatasetCli = async (
  env: Record<string, string | undefined> = process.env,
  fetchFn: SeedFetch = fetch,
): Promise<void> => {
  try {
    const config = readSeedConfig(env);
    await seedQaDataset(config, fetchFn);
  } catch (error) {
    console.error(
      `QA seed failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
};

export const maybeRunSeedQaDatasetCli = (
  directRun: boolean = isDirectRun(),
  run: () => Promise<void> = runSeedQaDatasetCli,
): void => {
  if (directRun) {
    void run();
  }
};

maybeRunSeedQaDatasetCli();
