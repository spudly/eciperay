// Build the bundled SSR runtime for #984.
//
// The web app's server entry (packages/web/src/ssrEntry.tsx) pulls in
// the @spudly/ui module graph, which ships untranspiled ESM that
// plain Node cannot load: DS pages import `react-native`, and
// react-native-svg's ESM assumes bundler resolution (its fabric
// specs call codegenNativeComponent, which react-native-web does not
// export — the .web.js variants avoid them). The Jest pipeline
// applies the web substitutions and transpiles the graph (see
// jest.config.cjs); production has no such pipeline, so the entry is
// bundled ahead of time with the same substitutions and the server
// loads the resulting self-contained ESM file with bare Node (see
// routes/ssr/attachSsrRoutes.ts).
//
// Usage: tsx scripts/buildSsrBundle.ts
// Output: packages/server/dist-ssr/renderApp.mjs — the ONE SSR
// bundle; the server renders every page through the router's static
// handler, so there are no per-route bundles to keep in sync.
import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {compileMessage} from '@lingui/message-utils/compileMessage';
import {build, type BuildOptions, type Plugin} from 'esbuild';

const serverRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

// Mirror of the jest.config.cjs substitution for react-native-svg's
// native-only sound module: it calls TurboModuleRegistry at import time,
// which react-native-web does not export, and no DS component uses it.
const svgSoundModuleStub: Plugin = {
  name: 'svg-sound-module-stub',
  setup(pluginBuild) {
    pluginBuild.onResolve({filter: /NativeSvgSoundModule(\.js)?$/}, () => ({
      path: path.join(serverRoot, 'src/test/svgSoundModuleStub.ts'),
    }));
  },
};

// The web graph writes relative imports with .js specifiers for
// .ts/.tsx files (NodeNext style); esbuild's .js → .ts substitution
// misses .tsx targets on case-sensitive filesystems, so resolve
// them explicitly (the Jest pipeline's mapper does the same).
const jsSpecifierPlugin: Plugin = {
  name: 'js-specifier',
  setup(pluginBuild) {
    pluginBuild.onResolve({filter: /^\.{1,2}\/.*\.js$/}, args => {
      const base = path.resolve(args.resolveDir, args.path.slice(0, -3));
      for (const ext of ['.tsx', '.ts']) {
        if (existsSync(`${base}${ext}`)) {
          return {path: `${base}${ext}`};
        }
      }
      return undefined;
    });
  },
};

// One copy of each context-carrying package, resolved from the web
// workspace: per-package installs would bundle duplicates and split
// their React contexts (the web Vitest config dedupes the same list
// for the same reason).
const dedupePlugin: Plugin = {
  name: 'dedupe-web-copies',
  setup(pluginBuild) {
    pluginBuild.onResolve(
      {filter: /^(react|react-dom|@spudly\/ui|@tanstack\/react-query)(\/.*)?$/},
      async args => {
        if (
          (args.pluginData as {dedupeDone?: boolean} | undefined)?.dedupeDone
        ) {
          return undefined;
        }
        const resolved = await pluginBuild.resolve(args.path, {
          kind: args.kind,
          resolveDir: path.join(serverRoot, '..', 'web'),
          pluginData: {dedupeDone: true},
        });
        if (resolved.errors.length > 0) {
          return {errors: resolved.errors};
        }
        return {path: resolved.path, external: resolved.external};
      },
    );
  },
};

// Lingui catalogs ship as .po files the Vite build compiles with
// the Lingui plugin; here the same compilation happens at bundle
// time: each entry's message is run through Lingui's ICU compiler,
// so the bundle's catalogs are the compiled token arrays the client
// build produces — NOT the raw .po strings. Raw strings would break
// every parameterized message (interpolation, plurals) in the SSR
// render, because @lingui/core activates compiled catalogs and only
// falls back to treating a string as a message id. An untranslated
// entry (empty msgstr) falls back to the msgid, as Lingui does.
const poMessagesPlugin: Plugin = {
  name: 'po-messages',
  setup(pluginBuild) {
    pluginBuild.onLoad({filter: /\.po$/}, args => {
      const text = readFileSync(args.path, 'utf8');
      const messages: Record<string, ReturnType<typeof compileMessage>> = {};
      const entryPattern =
        /msgid\s+((?:"(?:[^"\\]|\\.)*"\s*)+)msgstr\s+((?:"(?:[^"\\]|\\.)*"\s*)+)/g;
      const unquote = (block: string): string =>
        [...block.matchAll(/"(?:[^"\\]|\\.)*"/g)]
          .map(match => JSON.parse(match[0]) as string)
          .join('');
      for (const match of text.matchAll(entryPattern)) {
        const id = unquote(match[1] ?? '');
        if (id !== '') {
          const message = unquote(match[2] ?? '');
          messages[id] = compileMessage(message === '' ? id : message);
        }
      }
      return {
        contents: `export const messages = ${JSON.stringify(messages)};`,
        loader: 'js',
      };
    });
  },
};

// The web graph reads Vite's import.meta.env (lib/env.ts); the
// Dockerfile exposes the VITE_* values as build-time env, so bake
// them into the bundle the way the Vite build does.
const viteEnvKeys = [
  'VITE_API_BASE_URL',
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'VITE_POSTHOG_KEY',
  'VITE_POSTHOG_HOST',
  'VITE_PADDLE_CLIENT_TOKEN',
  'VITE_PADDLE_ENVIRONMENT',
  'VITE_APP_VERSION',
];
const envDefine: Record<string, string> = {
  // Without this, every `process.env.NODE_ENV` check in the bundled graph
  // stays a runtime lookup that is unset when the server loads the bundle,
  // so React (and other libraries with dev/prod branches) load their
  // development builds alongside — or instead of — the production ones:
  // the first render grew the server by ~550MB RSS (#1266). Defining it
  // at bundle time lets esbuild drop the dev branches entirely.
  'process.env.NODE_ENV': '"production"',
  // The Tamagui configuration CSS is served as the static
  // @spudly/ui/styles.css file (#1327), so the SSR render must not
  // inline that block into every document; this define is the switch
  // that makes TamaguiProvider skip it. The Vite client config sets
  // the same define so hydration matches the server render.
  'process.env.TAMAGUI_DID_OUTPUT_CSS': '"1"',
  'import.meta.env.MODE': '"production"',
  'import.meta.env.DEV': 'false',
  'import.meta.env.PROD': 'true',
  'import.meta.env.SSR': 'true',
};
for (const key of viteEnvKeys) {
  envDefine[`import.meta.env.${key}`] = JSON.stringify(
    process.env[key] ?? '',
  );
}

const buildOptions: BuildOptions = {
  bundle: true,
  define: envDefine,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  jsx: 'automatic',
  // Web-first resolution, mirroring jest.config.cjs moduleFileExtensions and
  // the web Vite build: .web variants avoid the native fabric codegen specs.
  resolveExtensions: [
    '.web.js',
    '.web.ts',
    '.web.tsx',
    '.ts',
    '.tsx',
    '.js',
    '.mjs',
    '.json',
  ],
  mainFields: ['module', 'main'],
  alias: {
    'react-native': 'react-native-web',
    'react-native-svg': 'react-native-svg/lib/module/index.js',
  },
  plugins: [
    svgSoundModuleStub,
    jsSpecifierPlugin,
    poMessagesPlugin,
    dedupePlugin,
  ],
  // Some bundled CommonJS dependencies call require() for Node builtins;
  // give the ESM output a real require. That is the ONLY banner line:
  // the bundle must load in a plain Node process with no simulated
  // browser (#984) — browser-only initialization lives behind the
  // browser entry's bootstrap and injected adapters, never in
  // process-wide globals that would change environment detection for
  // every module in the graph. scripts/smokeSsrBundle.ts proves it.
  banner: {
    js: "import {createRequire as __ssrCreateRequire} from 'node:module'; const require = __ssrCreateRequire(import.meta.url);",
  },
  logLevel: 'info',
};

await build({
  ...buildOptions,
  entryPoints: [path.join(serverRoot, '..', 'web', 'src', 'ssrEntry.tsx')],
  outfile: path.join(serverRoot, 'dist-ssr', 'renderApp.mjs'),
});
