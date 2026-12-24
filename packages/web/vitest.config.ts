import path from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

import {lingui} from '@lingui/vite-plugin';
import react from '@vitejs/plugin-react';
import {configDefaults, defineConfig} from 'vitest/config';

const coverageGlobs = JSON.parse(
  readFileSync(
    path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      'coverageGlobs.json',
    ),
    'utf8',
  ),
) as {include: string[]; exclude: string[]};

const pkgRoot = path.dirname(fileURLToPath(import.meta.url));
const monoRoot = path.resolve(pkgRoot, '../..');

export default defineConfig({
  // lingui() compiles the .po catalogs imported by src/i18n on the fly
  // (#588); this config does not inherit vite.config.ts plugins.
  plugins: [react(), lingui()],
  envDir: '../..',
  resolve: {
    // @spudly/ui is deduped for the same reason as react: it is installed
    // per workspace package, and a migrated client page (#1033) resolving
    // the client's copy gets a second Voice context from this package's
    // VoiceProvider copy, so useVoice throws "no VoiceProvider found".
    // @lingui/core + @lingui/react deduped as in vite.config.ts:
    // @lingui/react 6.13 keeps its I18n context per module copy, so a
    // client page resolving the client's copy throws "useLingui hook
    // was used without I18nProvider" under this package's provider.
    dedupe: [
      'react',
      'react-dom',
      '@tanstack/react-query',
      '@spudly/ui',
      '@lingui/core',
      '@lingui/react',
    ],
    // Platform extensions, web first (the design system's web
    // Storybook makes the same choice): @spudly/ui 1.15's root graph
    // reaches react-native-svg, whose package ships .web.js variants
    // of its entry modules; resolving those keeps the native fabric
    // codegen specs — which import APIs react-native-web does not
    // export — out of the web module graph.
    extensions: [
      '.web.tsx',
      '.web.ts',
      '.web.js',
      '.tsx',
      '.ts',
      '.jsx',
      '.js',
      '.json',
    ],
    alias: [
      // react-native-svg's sound module is native-only and breaks
      // web resolution (TurboModuleRegistry is not exported by
      // react-native-web) — see svgSoundModuleStub.ts. This entry
      // must precede the react-native alias below.
      {
        find: /^.*NativeSvgSoundModule(\.js)?$/,
        replacement: path.join(pkgRoot, 'svgSoundModuleStub.ts'),
      },
      // Same react-native substitution as vite.config.ts: design system
      // page components (@spudly/ui/pages) render React Native
      // primitives, resolved to react-native-web in web contexts.
      {find: /^react-native$/, replacement: 'react-native-web'},
      // @spudly/ui 1.15's Icon base imports react-native-svg. Its
      // CommonJS entry runtime-requires react-native (unparseable
      // Flow syntax in Node, and unreachable by the alias above), so
      // resolve the package to its ESM entry, whose module graph
      // Vite processes — and aliases — end to end.
      {
        find: /^react-native-svg$/,
        replacement: 'react-native-svg/lib/module/index.js',
      },
      // @spudly/ui 16.2's SelectField imports
      // @react-native-picker/picker; the package's react-native
      // entry is its Flow-typed js/ source (unparseable by Vite:
      // "Unexpected token 'typeof'"), so resolve the package to
      // its ESM entry, whose .web.js variants the extension
      // resolution above picks — the same treatment as
      // react-native-svg above (#806). Mirrors vite.config.ts.
      {
        find: /^@react-native-picker\/picker$/,
        replacement: path.join(
          monoRoot,
          'node_modules/@react-native-picker/picker/dist/module/index.js',
        ),
      },
      {
        find: /^@eciperay\/client\/test\/fixtures\/recipe$/,
        replacement: path.join(
          monoRoot,
          'packages/client/src/test/fixtures/recipe.ts',
        ),
      },
      // Same shared-core .po subpath aliases as vite.config.ts (#681):
      // explicit entries for the core catalogs, and the bare-package
      // alias anchored so it cannot prefix-match subpath imports.
      {
        find: /^@eciperay\/client\/i18n\/locales\/en-US\/messages\.po$/,
        replacement: path.join(
          monoRoot,
          'packages/client/src/i18n/locales/en-US/messages.po',
        ),
      },
      {
        find: /^@eciperay\/client\/i18n\/locales\/en-XA\/messages\.po$/,
        replacement: path.join(
          monoRoot,
          'packages/client/src/i18n/locales/en-XA/messages.po',
        ),
      },
      {
        find: /^@eciperay\/client$/,
        replacement: path.join(monoRoot, 'packages/client/src/index.ts'),
      },
      {
        find: '@eciperay/types',
        replacement: path.join(monoRoot, 'packages/types/src/index.ts'),
      },
      // Wrap @testing-library/react's render in TamaguiProvider: the ui
      // primitives are now @spudly/ui (Tamagui) adapters that need a theme.
      {
        find: '@testing-library/react',
        replacement: path.join(pkgRoot, 'src/test/rtlWithTheme.tsx'),
      },
    ],
  },
  test: {
    // Playwright specs live in e2e/, e2e-live/, e2e-prodlike/, and
    // e2e-prod/ and run under `playwright test` (npm run test:e2e /
    // test:e2e:live / test:e2e:prodlike, and the post-deploy
    // prod-smoke workflow), never under Vitest — its default include
    // pattern would otherwise collect them and fail.
    exclude: [
      ...configDefaults.exclude,
      'e2e/**',
      'e2e-live/**',
      'e2e-prodlike/**',
      'e2e-prod/**',
    ],
    environment: 'jsdom',
    globals: true,
    // #369: the 5s vitest default is tight for these render-heavy jsdom
    // suites — on a busy/shared machine the pre-commit affected-tests gate
    // flaked on rotating 5000ms timeouts in tests that pass standalone and
    // in CI (whole 508-test suite: ~86s wall in CI; individual tests are
    // sub-second to low-second). 15s is load headroom, not a mask: a test
    // that genuinely hangs still fails.
    testTimeout: 15000,
    hookTimeout: 15000,
    setupFiles: ['./src/test/setup.ts'],
    server: {
      deps: {
        // @spudly/ui/pages imports react-native; inlining keeps its
        // module graph inside Vite's pipeline so the react-native ->
        // react-native-web alias above applies (externalized, Node would
        // resolve the real react-native package and fail to parse it).
        inline: [
          /@tanstack/,
          /@eciperay/,
          /@dnd-kit/,
          /@spudly/,
          /react-native-web/,
          // @spudly/ui 1.15's root graph reaches react-native-svg
          // (its Icon base, via the accordion/disclosure icons);
          // externalized it loads natively and pulls the real
          // react-native package, which Node cannot parse — the
          // same failure the comment above describes.
          /react-native-svg/,
          // @spudly/ui 16.2's SelectField reaches
          // @react-native-picker/picker; inlining keeps it inside
          // Vite's pipeline so the ESM-entry alias above applies
          // instead of Node loading its Flow-typed source (#806).
          /@react-native-picker/,
        ],
      },
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: coverageGlobs.include,
      exclude: coverageGlobs.exclude,
      thresholds: {lines: 100, functions: 100, branches: 100, statements: 100},
    },
  },
});
