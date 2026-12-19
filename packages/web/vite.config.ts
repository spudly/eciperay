import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {lingui} from '@lingui/vite-plugin';
import posthog from '@posthog/rollup-plugin';
import react from '@vitejs/plugin-react';
import {defineConfig, loadEnv} from 'vite';

import {createApiProxy} from './viteProxy.js';

const pkgRoot = path.dirname(fileURLToPath(import.meta.url));
const monoRoot = path.resolve(pkgRoot, '../..');

const webPackageJson = JSON.parse(
  readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'),
) as {version?: string};
const appVersion = webPackageJson.version ?? 'unknown';

// Vite 8 transforms with Oxc (via Rolldown), which has no per-feature
// `supported` map like esbuild's: syntax lowering is governed solely by
// the transform target, and 'esnext' performs no lowering at all. That
// preserves the intent of the old esbuild
// `supported: { destructuring: true }` flag — esbuild 0.28+ errors when
// lowering destructuring for Vite's default browser targets, and our
// minimums run modern syntax natively — so destructuring (and every
// other modern feature) stays native instead of being lowered. (#195)
const noLoweringTarget = 'esnext' as const;

const createPostHogSourceMapPlugin = (mode: string) => {
  if (mode !== 'production') {
    return null;
  }
  const apiKey = process.env['POSTHOG_API_KEY'];
  const projectId = process.env['POSTHOG_PROJECT_ID'];
  if (!apiKey || !projectId) {
    return null;
  }
  return posthog({
    personalApiKey: apiKey,
    projectId,
    host: process.env['POSTHOG_API_HOST'] ?? 'https://us.posthog.com',
    sourcemaps: {
      enabled: true,
      releaseName: 'eciperay-web',
      releaseVersion:
        process.env['GITHUB_SHA'] ??
        process.env['npm_package_version'] ??
        'unknown',
      deleteAfterUpload: true,
    },
  });
};

export default defineConfig(({mode, isSsrBuild}) => {
  const env = loadEnv(mode, monoRoot, '');
  const port = Number(env['VITE_PORT'] ?? 8081);
  const apiPort = env['PORT'] ?? '8080';
  const apiTarget = `http://localhost:${apiPort}`;
  const posthogPlugin = createPostHogSourceMapPlugin(mode);

  return {
    // lingui() compiles the .po catalogs imported by src/i18n on the fly
    // (#588) — there is no committed compiled messages.ts anymore.
    plugins: [react(), lingui(), ...(posthogPlugin ? [posthogPlugin] : [])],
    define: {
      // Tamagui and its dependencies reference process.env at runtime.
      // Vite does not polyfill process by default, so provide a minimal stub.
      'process.env': {},
      // The Tamagui configuration CSS is output as the static
      // @spudly/ui/styles.css file imported by the entry (#1327), so
      // TamaguiProvider must not also emit it inline in the client.
      // The specific key wins over the process.env stub above (the
      // Storybook config relies on the same precedence).
      'process.env.TAMAGUI_DID_OUTPUT_CSS': JSON.stringify('1'),
      // The web package version (kept in sync across the monorepo) is the
      // app version attached to analytics context such as feedback events.
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion),
    },
    envDir: '../..',
    oxc: {target: noLoweringTarget},
    optimizeDeps: {rolldownOptions: {transform: {target: noLoweringTarget}}},
    build: {
      rolldownOptions: {
        treeshake: {
          // Route-level code splitting (#1325): @spudly/ui's package
          // metadata declares no sideEffects field, so without this
          // the bundler must assume every module behind its root
          // barrel (which re-exports every page) has side effects and
          // keep all of them in the entry's static graph — making
          // per-route chunks pointless, since the shell's one root
          // import (VoiceProvider) would drag in every page. The DS
          // modules are component/token definitions: a module that
          // no retained code references contributes nothing at
          // runtime, so unused DS modules may be dropped. Modules
          // that ARE referenced keep their top-level code exactly as
          // before; every other package keeps the default assumption.
          moduleSideEffects: (id: string): boolean =>
            !id.includes('@spudly/ui/'),
        },
      },
      sourcemap: mode === 'production',
      // Only an SSR build may use the raised limit: a server bundle is
      // loaded once by Node, so a single ~2,273 kB chunk is accepted
      // for the unified SSR route tree (no lazy boundary to split at
      // today). The client build must NOT inherit this — its chunks are
      // downloaded by browsers, so it keeps Vite's default 500 kB
      // limit and the warning stays visible until the client bundle is
      // code-split (#1137). Note the production SSR bundle itself is
      // built by esbuild (packages/server/scripts/buildSsrBundle.ts),
      // not Vite; this scoping covers any Vite SSR build and, more
      // importantly, stops the raised limit leaking to the client.
      chunkSizeWarningLimit: isSsrBuild ? 2300 : 500,
    },
    server: {port, proxy: {'/api': createApiProxy(apiTarget)}},
    resolve: {
      // @spudly/ui is deduped for the same reason as react: it is installed
      // per workspace package, and a migrated client page (#1033) resolving
      // the client's copy gets a second Voice context from this package's
      // VoiceProvider copy, so useVoice throws "no VoiceProvider found".
      dedupe: ['react', 'react-dom', '@tanstack/react-query', '@spudly/ui'],
      // Platform extensions, web first (the design system's web
      // Storybook makes the same choice): @spudly/ui 1.15's root graph
      // reaches react-native-svg, whose package ships .web.js
      // variants of its entry modules; resolving those keeps the
      // native fabric codegen specs — which import APIs
      // react-native-web does not export — out of the web bundle.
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
        // the web build (TurboModuleRegistry is not exported by
        // react-native-web) — see svgSoundModuleStub.ts. This entry
        // must precede the react-native alias below.
        {
          find: /^.*NativeSvgSoundModule(\.js)?$/,
          replacement: path.join(pkgRoot, 'svgSoundModuleStub.ts'),
        },
        // Design system page components (@spudly/ui/pages) render React
        // Native primitives such as FlatList; the web build resolves
        // react-native to react-native-web, the same substitution the
        // design system's web Storybook makes. Exact-name alias only:
        // subpath imports (react-native/...) are not used and must not
        // be rewritten.
        {find: /^react-native$/, replacement: 'react-native-web'},
        // @spudly/ui 1.15's Icon base imports react-native-svg;
        // resolve the package to its ESM entry so the extension
        // resolution above applies through its module graph.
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
        // react-native-svg above (#806).
        {
          find: /^@react-native-picker\/picker$/,
          replacement: path.join(
            monoRoot,
            'node_modules/@react-native-picker/picker/dist/module/index.js',
          ),
        },
        // The shared core .po catalogs (#681) are subpath imports of
        // @eciperay/client: resolve them to the client source files
        // explicitly. The bare-package alias below is anchored — an
        // unanchored string alias prefix-matches every subpath and
        // rewrites it to src/index.ts/<subpath>, which does not exist.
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
      ],
    },
  };
});
