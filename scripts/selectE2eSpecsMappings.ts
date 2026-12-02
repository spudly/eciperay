// The change-to-spec mappings for the e2e spec selector (split from
// selectE2eSpecs.ts under #732 T12; no behavior changes).

export type AreaMapping = {
  /** Path globs (`**` crosses directories, `*` stays within one segment). */
  patterns: string[];
  mocked: string[];
  live: string[];
};

export const AREA_MAPPINGS: AreaMapping[] = [
  {
    // Auth pages/components and the client/server auth surface. The live
    // auth spec is the one that used to send a real password-reset email
    // on every run (issue #438); scoping means it runs only when
    // auth-adjacent code changes.
    patterns: [
      'packages/web/src/pages/auth/**',
      'packages/web/src/components/AuthProvider*',
      'packages/web/src/lib/authApi*',
      'packages/web/src/lib/authDeepLink*',
      'packages/client/src/**/auth*',
      'packages/server/src/**/auth*',
    ],
    mocked: ['e2e/signed-out.spec.ts'],
    live: [
      'e2e-live/auth.spec.ts',
      'e2e-live/public.spec.ts',
      'e2e-live/sign-out.spec.ts',
    ],
  },
  {
    patterns: [
      'packages/web/src/pages/recipes/**',
      'packages/web/src/pages/*RecipePage*',
      'packages/web/src/pages/RecipesPage*',
      'packages/web/src/pages/EditVersionPage*',
      'packages/client/src/**/recipe*',
      'packages/server/src/**/recipe*',
    ],
    mocked: ['e2e/recipes.spec.ts', 'e2e/mobile-web.spec.ts'],
    live: ['e2e-live/recipes.spec.ts'],
  },
  {
    // The signed-out (public) rendering of the unified Recipes page
    // (#622) is exercised by the signed-out specs, not only the recipes
    // specs: the mocked signed-out spec covers its rendering and
    // pagination, and the live public spec covers its render against
    // the QA dataset. This mapping unions with the recipes mapping
    // above, so a RecipesPage change runs both sets.
    patterns: ['packages/web/src/pages/RecipesPage*'],
    mocked: ['e2e/signed-out.spec.ts'],
    live: ['e2e-live/public.spec.ts'],
  },
  {
    patterns: [
      'packages/web/src/pages/mealPlans/**',
      'packages/web/src/pages/MealPlan*Page*',
      'packages/web/src/pages/meals/**',
      'packages/web/src/pages/Meal*Page*',
      'packages/web/src/pages/CookingModePage*',
      'packages/web/src/pages/cooks/**',
      'packages/client/src/**/meal*',
      'packages/server/src/**/meal*',
      'packages/server/src/**/cook*',
    ],
    mocked: ['e2e/meal-plans.spec.ts', 'e2e/mobile-web.spec.ts'],
    live: ['e2e-live/meal-plans.spec.ts', 'e2e-live/cook-log.spec.ts'],
  },
  {
    patterns: [
      'packages/web/src/pages/import/**',
      'packages/web/src/pages/Import*Page*',
      'packages/client/src/**/import*',
      'packages/server/src/**/import*',
    ],
    mocked: [],
    live: ['e2e-live/imports.spec.ts'],
  },
  {
    patterns: [
      'packages/web/src/pages/public/**',
      'packages/web/src/pages/MarketingLandingPage*',
      'packages/web/src/pages/PrivacyPolicyPage*',
      'packages/web/src/pages/seo/**',
      'packages/client/src/**/sharing*',
      'packages/server/src/**/sharing*',
    ],
    mocked: ['e2e/signed-out.spec.ts'],
    live: ['e2e-live/public.spec.ts', 'e2e-live/sharing.spec.ts'],
  },
  {
    patterns: [
      'packages/web/src/pages/account/**',
      'packages/web/src/pages/ProfilePage*',
      'packages/web/src/pages/ConsentPreferencesPage*',
      'packages/web/src/pages/billing/**',
      'packages/web/src/pages/PayPage*',
      'packages/client/src/**/account*',
      'packages/client/src/**/profile*',
      'packages/server/src/**/account*',
      'packages/server/src/**/billing*',
    ],
    mocked: ['e2e/profile.spec.ts'],
    live: [],
  },
  {
    patterns: [
      'packages/web/src/pages/tags/**',
      'packages/web/src/pages/AddPage*',
      'packages/web/src/pages/ManualEntryPage*',
      'packages/web/src/pages/ai/**',
      'packages/web/src/pages/AiSessionHost*',
      'packages/web/src/pages/GenerateAiPage*',
      'packages/client/src/**/tag*',
      'packages/server/src/**/tag*',
      'packages/server/src/**/ai*',
    ],
    mocked: ['e2e/recipes.spec.ts'],
    live: ['e2e-live/recipes.spec.ts', 'e2e-live/imports.spec.ts'],
  },
];

/** Files that select both suites in full when changed. */
export const FULL_BOTH_PATTERNS = [
  'package.json',
  'package-lock.json',
  // Shared root configuration: the base tsconfig is extended by every
  // package (including web), turbo orchestrates the build the suites run
  // against, and patches/ rewrites installed dependencies at install time.
  'tsconfig.json',
  'tsconfig.base.json',
  'turbo.json',
  'patches/**',
  '.github/workflows/e2e.yml',
  'scripts/selectE2eSpecs.ts',
  'scripts/selectE2eSpecs.test.ts',
  'scripts/affectedFiles.ts',
  'packages/web/package.json',
  'packages/web/playwright.config.ts',
  'packages/web/playwright.live.config.ts',
  'packages/web/src/main.tsx',
  'packages/web/src/index.css',
  'packages/web/src/routes/**',
  'packages/web/src/components/**',
  'packages/web/index.html',
  'packages/web/vite.config.*',
];

/** Trees whose unmapped files fail open to both full suites. */
export const FAIL_OPEN_PREFIXES = [
  'packages/web/',
  'packages/client/',
  'packages/server/',
];
