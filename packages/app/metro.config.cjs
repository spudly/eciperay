const path = require('node:path');

const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const {
  withExpoSerializers,
} = require('@expo/metro-config/build/serializer/withExpoSerializers');
const {
  unstableBeforeAssetSerializationDebugIdPlugin,
} = require('posthog-react-native/metro');

const {resolveRequest} = require('./metroResolveRequest.cjs');
const {writeEnvShim} = require('./scripts/envShim.cjs');

// The exported config is wrapped in withExpoSerializers (bottom of this
// file): the default React Native serializer never executes
// serializer.unstable_beforeAssetSerializationPlugins, which is the hook the
// PostHog plugin (below) uses to inject the debug ID that links bundles to
// their source maps — without the Expo serializer the plugin is silently
// inert. (@expo/metro-config 58 removed the packed source-map format and
// the patchMetroSourceMapStringForPackedMaps patch that Metro's standalone
// .map endpoint needed to read it; the 58 serializer emits standard source
// maps, so no patch is required.)

const projectRoot = __dirname; // packages/app/
const monorepoRoot = path.resolve(projectRoot, '../..'); // repo root

// Bake only mobile client env into env-shim.js for @env imports at bundle time.
writeEnvShim({
  monorepoRoot,
  outputPath: path.resolve(projectRoot, 'env-shim.js'),
});

const appReact = path.resolve(monorepoRoot, 'node_modules/react');

const config = mergeConfig(getDefaultConfig(projectRoot), {
  watchFolders: [monorepoRoot],
  resolver: {
    nodeModulesPaths: [
      path.resolve(projectRoot, 'node_modules'),
      path.resolve(monorepoRoot, 'node_modules'),
    ],
    // Prevent Metro from resolving react from packages/client/node_modules (duplicate copy).
    disableHierarchicalLookup: true,
    extraNodeModules: {
      '@env': path.resolve(projectRoot, 'env-shim.js'),
      'react': appReact,
    },
    // The resolver lives in metroResolveRequest.cjs so it can be unit
    // tested: it handles @eciperay/client's NodeNext ESM imports and
    // scopes the client's `zod` import to its declared zod 4 copy.
    resolveRequest,
  },
});

// Storybook CI builds (.github/workflows/chromatic-rn.yml) set
// STORYBOOK_ENABLED=true in the gradle step's environment, which the
// bundling process inherits. The two adjustments at the bottom of
// this file apply only to those builds; app bundling is untouched.
const isStorybookBuild = process.env.STORYBOOK_ENABLED === 'true';

// Production bundles normally receive EXPO_PUBLIC_* values from
// babel-preset-expo's inlining, but this app uses
// @react-native/babel-preset, and @expo/metro-config's serializer env
// plugin deliberately skips production builds — so in a release
// bundle Storybook.tsx's process.env.EXPO_PUBLIC_STORYBOOK_* reads
// would all be undefined and Chromatic could not drive the Storybook
// over websockets. Inject the values as a virtual prelude module
// instead (the same mechanism @expo/metro-config uses for dev
// bundles): wrap the serializer and splice the module in right after
// the React Native prelude that creates process.env.
const wrapSerializerWithStorybookEnv = customSerializer => {
  const storybookEnv = {};
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('EXPO_PUBLIC_STORYBOOK_')) {
      storybookEnv[key] = process.env[key];
    }
  }
  if (Object.keys(storybookEnv).length === 0) {
    return customSerializer;
  }
  const {default: CountingSet} = require('metro/src/lib/CountingSet');
  // The injected code must stay on one line: Metro's serializer
  // accounting assumes the virtual module's declared lineCount.
  const code =
    'process.env=Object.defineProperties(process.env, {' +
    Object.entries(storybookEnv)
      .map(
        ([key, value]) =>
          `${JSON.stringify(key)}: {value: ${JSON.stringify(value)}}`,
      )
      .join(',') +
    '});';
  const storybookEnvModule = {
    dependencies: new Map(),
    getSource: () => Buffer.from(code),
    inverseDependencies: new CountingSet(),
    path: '\0eciperay:storybook-env',
    output: [
      {type: 'js/script/virtual', data: {code, lineCount: 1, map: []}},
    ],
  };
  return async (entryPoint, preModules, graph, options) => {
    const injected = [...preModules];
    injected.splice(1, 0, storybookEnvModule);
    return customSerializer(entryPoint, injected, graph, options);
  };
};

const exportedConfig = withExpoSerializers({
  ...config,
  transformer: {
    ...config.transformer,
    // Compile Lingui .po catalogs on the fly (#588) instead of importing
    // committed compiled messages.ts files. The transformer is composed
    // locally (metroTransformer.cjs): @lingui/metro-transformer is
    // hoisted to the monorepo root, so its bundled upstream babel
    // transformer resolves to the root's older React Native toolchain,
    // which cannot parse Flow syntax in this app's react-native version
    // and broke the Android release bundle.
    babelTransformerPath: path.resolve(projectRoot, 'metroTransformer.cjs'),
  },
  resolver: {
    ...config.resolver,
    sourceExts: [...(config.resolver?.sourceExts ?? []), 'po'],
  },
  serializer: {
    ...config.serializer,
    unstable_beforeAssetSerializationPlugins: [
      ...(config.serializer?.unstable_beforeAssetSerializationPlugins ?? []),
      unstableBeforeAssetSerializationDebugIdPlugin,
    ],
  },
});

if (isStorybookBuild) {
  // .rnstorybook/storybook.requires.ts loads the stories through
  // require.context, which Metro only transforms when this flag is
  // enabled (its default is false). The app entry never uses
  // require.context, so enabling it for Storybook bundles only
  // leaves app bundling unchanged.
  exportedConfig.transformer.unstable_allowRequireContext = true;
  exportedConfig.serializer.customSerializer =
    wrapSerializerWithStorybookEnv(
      exportedConfig.serializer.customSerializer,
    );
}

module.exports = exportedConfig;
