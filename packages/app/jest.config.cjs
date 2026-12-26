const os = require('node:os');

module.exports = {
  preset: '@react-native/jest-preset',
  // Cap local workers at 2 (never above Jest's own cores-1 sizing): the
  // default pool oversubscribes small shared-vCPU machines. On CI the key
  // is omitted entirely, leaving Jest's default (cores - 1) untouched.
  // The CI check compares against the literal 'true': a truthy CI='false'
  // must still count as a local run and keep the cap.
  ...(process.env.CI === 'true'
    ? {}
    : {maxWorkers: Math.max(1, Math.min(2, os.availableParallelism() - 1))}),
  testTimeout: 15_000,
  setupFiles: ['<rootDir>/jest.env.js'],
  setupFilesAfterEnv: ['./jest.setup.js'],
  // Teardown clears QueryClients, but React Native / TanStack Query can still
  // leave open handles after the suite finishes (local pre-commit and CI).
  forceExit: true,
  testPathIgnorePatterns: [
    '/node_modules/',
    'env-shim.test.js', // env shim for moduleNameMapper; not a test suite
    'src/__tests__/fixtures/', // shared fixture helpers; not test suites
    'src/__tests__/testUtils.tsx', // shared test helpers; not a test suite
  ],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts', // type declaration files only
    '!src/navigation/types.ts', // type aliases only, no runtime code
    '!src/lib/env.ts', // typeof branch unreachable when shim always provides a string
    '!src/lib/supabase.ts', // createSupabaseClient wrapper; tested via supabase.test.ts
    '!src/navigation/*.tsx', // React Navigation setup; no business logic to unit-test
    '!src/navigation/getComponentShowcaseScreen.ts', // dev-only dynamic require
    '!src/screens/ComponentShowcaseScreen.tsx', // dev-only showcase entry
    '!src/components/**', // mirrored components; covered by screen/view tests and co-located demos
    '!src/**/*.stories.tsx', // Storybook stories (#991); rendered by Storybook/Chromatic, not Jest
    '!src/stories/**', // seed stories for the host RN Storybook (#991)
    '!src/__tests__/testUtils.tsx', // shared render/query helpers; not app code
    '!src/i18n/locales/**', // generated Lingui catalogs (#465)
    '!src/i18n/polyfills.ts', // side-effect-only Intl polyfill imports (#465)
  ],
  coverageThreshold: {
    global: {branches: 100, functions: 100, lines: 100, statements: 100},
  },
  moduleNameMapper: {
    '^@env$': '<rootDir>/env-shim.test.js',
    '^@eciperay/client/test/fixtures/recipe$':
      '<rootDir>/../client/src/test/fixtures/recipe.ts',
    // Shared core .po catalogs (#681): Jest's resolver cannot follow the
    // client's exports map to a .po file, so map them to the source
    // files directly (the .po transform below compiles them).
    '^@eciperay/client/i18n/locales/([^/]+)/messages\\.po$':
      '<rootDir>/../client/src/i18n/locales/$1/messages.po',
    '^@eciperay/client$': '<rootDir>/../client/src/index.ts',
    // @spudly/ui is installed per workspace package (app and client each
    // carry a copy in their own node_modules), so without this mapping a
    // migrated client page (#1033) resolves the client's copy while this
    // package's VoiceProvider comes from the app's copy — two module
    // instances, two Voice contexts, and useVoice throws "no
    // VoiceProvider found" inside the client pages. Force every import
    // in this test run onto the app's single copy (Metro already does
    // the equivalent via nodeModulesPaths + disableHierarchicalLookup).
    '^@spudly/ui$': '<rootDir>/node_modules/@spudly/ui',
    // @spudly/ui 23 is subpaths-only (the layer barrels are gone), so
    // the root-only mapping above no longer covers any real import:
    // every widget/page import is a per-module subpath. Without this
    // mapping those subpaths resolve per importing file — client pages
    // imported via @eciperay/client land on the client's copy while
    // this package's VoiceProvider comes from the app's copy, and
    // useVoice throws "no VoiceProvider found" (23 removed the default
    // voice the split silently relied on). Force every subpath onto
    // the app copy's dist entry, mirroring the exports map.
    '^@spudly/ui/(.*)$': '<rootDir>/node_modules/@spudly/ui/dist/$1',
    // React is hoisted to the workspace root node_modules (same pattern as
    // metro.config.cjs); the app package has no local react copy.
    '^react$': '<rootDir>/../../node_modules/react',
    // react-native-safe-area-context is a direct dependency of this
    // package, but npm nests its copy under packages/app/node_modules
    // while tamagui is hoisted to the workspace root — so when a root
    // @tamagui/* module imports it, Jest's upward resolution from the
    // root node_modules finds no copy and fails with "Cannot find
    // module" (surfaced by the react-native 0.89 bump's install-tree
    // reshuffle). Force every import onto the app's single copy, the
    // same pattern as the @spudly/ui mapping above.
    '^react-native-safe-area-context$':
      '<rootDir>/node_modules/react-native-safe-area-context',
    // @lingui/react and @lingui/core are installed per workspace package
    // (app and client each carry a nested copy; there is no root copy),
    // so client pages imported into this run resolve the client's
    // @lingui/react while this package's I18nProvider comes from the
    // app's copy — two instances, and useLingui throws "used without
    // I18nProvider" (surfaced by the Lingui 6.12 → 6.13 bump's
    // install-tree reshuffle). Force every import onto the app's single
    // copies, as with @spudly/ui; the exports-only @lingui packages have
    // no "main", so the mappings point at their dist entry files.
    '^@lingui/react$': '<rootDir>/node_modules/@lingui/react/dist/index.mjs',
    '^@lingui/core$': '<rootDir>/node_modules/@lingui/core/dist/index.mjs',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-native-async-storage|@react-navigation|react-native-reanimated|react-native-worklets|react-native-safe-area-context|react-native-screens|react-native-blob-util|react-native-gesture-handler|react-native-draggable-flatlist|@tanstack/react-query|@eciperay|@spudly|tamagui|@tamagui|@lingui|@messageformat|@formatjs)/)', // @lingui/core + its @messageformat deps and the @formatjs Intl polyfills are ESM-only — transform them like tamagui (#465, #889)
  ],
  // Explicit babel-jest transform: tamagui/@spudly are hoisted to the
  // workspace root node_modules, outside babel's config-file lookup, so point
  // at the app's babel config directly. Also covers .mjs/.cjs (tamagui ESM).
  transform: {
    '^.+\\.(js|ts|tsx|mjs|cjs)$': [
      'babel-jest',
      // Tamagui/@spudly are hoisted to the workspace root node_modules, outside
      // babel's config-file lookup, so point at the app's babel config directly.
      // <rootDir> is not expanded here; resolve relative to this config file.
      {configFile: require('node:path').join(__dirname, 'babel.config.cjs')},
    ],
    '^.+\\.(bmp|gif|jpg|jpeg|mp4|png|psd|svg|webp)$':
      '@react-native/jest-preset/jest/assetFileTransformer.js',
    // Lingui catalogs are imported as .po files (#588); babel-jest cannot
    // load them, so compile them through the same @lingui/cli API the
    // Metro transformer uses (see jestPoTransformer.cjs).
    '^.+\\.po$': '<rootDir>/jestPoTransformer.cjs',
  },
};
