const path = require('node:path');

const {resolve: metroResolve} = require('metro-resolver');

const projectRoot = __dirname; // packages/app/
const monorepoRoot = path.resolve(projectRoot, '../..'); // repo root
const clientRoot = path.resolve(monorepoRoot, 'packages/client');

// Metro applies platform-extension selection only to extensionless
// requests, so a compiled package's explicit ".js" import of a
// platform-split module (e.g. @spudly/ui's "./nativePicker.js", whose
// native half is "./nativePicker.native.js") resolves the plain file
// on every platform — and the plain picker's compiled entry bypasses
// RN codegen (#851). On native platforms, try the platform and
// ".native" variants first (the same rewrite the design-system's
// storybook resolver applies to its sources); web keeps the plain
// module, and a missing variant falls through to normal resolution.
const resolvePlatformVariant = (context, moduleName, platform) => {
  if (platform !== 'android' && platform !== 'ios') {
    return null;
  }
  if (
    !moduleName.endsWith('.js') ||
    (!moduleName.startsWith('./') && !moduleName.startsWith('../'))
  ) {
    return null;
  }
  const base = moduleName.slice(0, -'.js'.length);
  for (const variant of [`${base}.${platform}.js`, `${base}.native.js`]) {
    try {
      return metroResolve(context, variant, platform);
    } catch {
      // Variant not present on disk — try the next one, then the
      // plain module.
    }
  }
  return null;
};

const resolveTypeScriptEsmImport = (context, moduleName, platform) => {
  const platformVariant = resolvePlatformVariant(context, moduleName, platform);
  if (platformVariant) {
    return platformVariant;
  }
  try {
    return metroResolve(context, moduleName, platform);
  } catch (error) {
    if (
      moduleName.endsWith('.js') &&
      (moduleName.startsWith('./') || moduleName.startsWith('../'))
    ) {
      return metroResolve(context, moduleName.slice(0, -3), platform);
    }
    throw error;
  }
};

const resolveRequest = (context, moduleName, platform) => {
  // @eciperay/client declares zod ^4 and uses the Zod 4 top-level formats
  // (z.email). With disableHierarchicalLookup and the app-first
  // nodeModulesPaths in metro.config.cjs, a bare `zod` import from client
  // files would resolve to the app-local zod 3 copy (an Expo transitive
  // dependency), which has no z.email — so resolve `zod` from the
  // monorepo root (the client's declared copy) when the importer is a
  // client file. Every other package keeps the default resolution and
  // its own zod copy.
  if (
    moduleName === 'zod' &&
    context.originModulePath.startsWith(clientRoot + path.sep)
  ) {
    return metroResolve(
      {
        ...context,
        nodeModulesPaths: [path.resolve(monorepoRoot, 'node_modules')],
      },
      moduleName,
      platform,
    );
  }
  // @eciperay/client uses NodeNext ESM imports (e.g. ./AuthProvider.js → AuthProvider.tsx).
  return resolveTypeScriptEsmImport(context, moduleName, platform);
};

module.exports = {resolveRequest};
