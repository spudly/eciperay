const path = require('node:path');

const {resolve: metroResolve} = require('metro-resolver');

const projectRoot = __dirname; // packages/app/
const monorepoRoot = path.resolve(projectRoot, '../..'); // repo root
const clientRoot = path.resolve(monorepoRoot, 'packages/client');

// Compiled packages authored with NodeNext ESM specifiers import their
// platform-split modules with an explicit ".js" extension (e.g.
// @spudly/ui's SelectField imports "./nativePicker.js", with the native
// half emitted as "./nativePicker.native.js"). Metro's resolver only
// applies platform-extension selection to extensionless requests: an
// explicit ".js" request resolves the plain file on every platform, so
// the native variant is never selected and the plain module's routing
// reaches the compiled picker entry that bypasses RN codegen (#851 —
// the same rewrite the design-system's own storybook resolver applies
// to its sources). On native platforms, try the platform and ".native"
// variants of an explicit ".js" request first; web keeps the plain
// module, and a variant that does not exist falls through to the
// normal resolution below.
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
