// Build the bundled SSR runtime entry for #304.
//
// The public-recipe renderer (src/lib/renderPublicRecipe.tsx) pulls in the
// @spudly/ui module graph, which ships untranspiled ESM that plain Node
// cannot load: DS pages import `react-native`, and react-native-svg's ESM
// assumes bundler resolution (its fabric specs call codegenNativeComponent,
// which react-native-web does not export — the .web.js variants avoid them).
// The Jest pipeline applies the web substitutions and transpiles the graph
// (see jest.config.cjs); production has no such pipeline, so the renderer is
// bundled ahead of time with the same substitutions and the server loads the
// resulting self-contained ESM file with bare Node (see ssrRouteTable).
//
// Usage: tsx scripts/buildSsrBundle.ts
// Output: one bundle per entry in ssrBundleEntries below, written to
// packages/server/dist-ssr/ (renderPublicRecipe.mjs for the #304
// public-recipe renderer, renderRecipes.mjs for the #622 /recipes
// renderer, loaded as the recipe bundle's sibling — see
// ssrRouteTable). #984 tranche T1 generalised the build into this
// entry table: a new SSR renderer is one new row here plus one row
// in the route table.
import path from 'node:path';
import {fileURLToPath} from 'node:url';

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

const buildOptions: BuildOptions = {
  bundle: true,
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
  plugins: [svgSoundModuleStub],
  // Some bundled CommonJS dependencies call require() for Node builtins;
  // give the ESM output a real require.
  banner: {
    js: "import {createRequire as __ssrCreateRequire} from 'node:module'; const require = __ssrCreateRequire(import.meta.url);",
  },
  logLevel: 'info',
};

// The SSR bundle entries, one per renderer in the route table
// (src/routes/ssr/ssrRouteTable.ts): `entry` is the renderer module
// under src/lib/, `outfile` its bundle file under dist-ssr/.
const ssrBundleEntries = [
  {entry: 'renderPublicRecipe.tsx', outfile: 'renderPublicRecipe.mjs'},
  {entry: 'renderRecipes.tsx', outfile: 'renderRecipes.mjs'},
];

for (const {entry, outfile} of ssrBundleEntries) {
  await build({
    ...buildOptions,
    entryPoints: [path.join(serverRoot, 'src/lib', entry)],
    outfile: path.join(serverRoot, 'dist-ssr', outfile),
  });
}
