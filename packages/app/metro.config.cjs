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
// over websockets. Instead, wrap the serializer and append the
// assignments to the React Native prelude module (which creates
// process.env and runs before every other module) — the same net
// effect as @expo/metro-config's dev-bundle env injection.
const storybookEnvAssignments = () => {
  const assignments = [];
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('EXPO_PUBLIC_STORYBOOK_')) {
      const assignment = `process.env[${JSON.stringify(key)}]=${JSON.stringify(process.env[key])};`;
      assignments.push(assignment);
    }
  }
  return assignments.join('');
};

const wrapSerializerWithStorybookEnv = customSerializer => {
  const assignments = storybookEnvAssignments();
  if (assignments === '') {
    return customSerializer;
  }
  return (entryPoint, preModules, graph, options) => {
    const prelude = preModules.find(
      module => module.path === '__prelude__',
    );
    if (prelude) {
      // Append without a newline so the prelude's declared lineCount
      // stays accurate.
      prelude.output[0].data.code += assignments;
    }
    return customSerializer(entryPoint, preModules, graph, options);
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
