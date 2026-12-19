import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';

/**
 * Load the built SSR renderer bundle (#1266).
 *
 * The server runs under tsx in production (`npm run start` →
 * `tsx src/server.ts`, see the Dockerfile CMD), and tsx's module
 * loader re-transforms every module it loads — including the
 * pre-bundled, already-compiled `dist-ssr/renderApp.mjs`. Measured
 * on the #1264 harness, importing the 6.0 MB bundle through that
 * loader grew the process by ~500 MB RSS (heap ~24 MB → ~373 MB):
 * the transform output and its retained caches, not the web graph
 * itself, were the first-render footprint lead (2) chased. Loaded
 * through a plain Node import in a bare process the same bundle
 * costs ~74 MB.
 *
 * So the bundle is evaluated with `vm.SourceTextModule` instead:
 * V8 compiles the bundle source directly, bypassing the tsx loader
 * hooks entirely, and `import.meta.url` is initialized to the
 * bundle's real file URL so its `createRequire(import.meta.url)`
 * banner resolves exactly as it does under a native import. The
 * bundle is self-contained — its only static import is
 * `node:module` — so the linker only has to bridge Node builtins,
 * which it wraps as synthetic modules over a native import.
 *
 * `vm` modules need `--experimental-vm-modules` (the production
 * start script sets it via NODE_OPTIONS). When the flag is absent
 * (local dev, tests), the loader falls back to the native dynamic
 * import it replaced — same renderer, pre-fix footprint.
 */
type SsrBundleModule = {
  appSsrRenderer?: unknown;
};

type SourceTextModuleLike = {
  link: (
    linker: (
      specifier: string,
    ) => Promise<vm.SyntheticModule>,
  ) => Promise<void>;
  evaluate: () => Promise<void>;
  namespace: SsrBundleModule;
};

const wrapAsSyntheticModule = async (
  specifier: string,
  referencingIdentifier: string,
): Promise<vm.SyntheticModule> => {
  const target = (await import(specifier)) as Record<string, unknown>;
  const exportNames = new Set<string>(Object.keys(target));
  // Node builtins expose their CommonJS surface as the default
  // export; a bundled `import pkg from 'node:...'` reads it through
  // the synthetic module's `default` binding.
  exportNames.add('default');
  return new vm.SyntheticModule(
    [...exportNames],
    function () {
      for (const name of exportNames) {
        this.setExport(name, name === 'default' ? target['default'] ?? target : target[name]);
      }
    },
    {identifier: `${referencingIdentifier} -> ${specifier}`},
  );
};

const loadViaVmModule = async (
  bundlePath: string,
): Promise<SsrBundleModule> => {
  const bundleUrl = pathToFileURL(bundlePath).href;
  const code = await readFile(bundlePath, 'utf8');
  const SourceTextModule = (
    vm as unknown as {
      SourceTextModule?: new (
        code: string,
        options: {
          identifier: string;
          initializeImportMeta: (meta: {url: string}) => void;
          importModuleDynamically: (
            specifier: string,
            referencer: {identifier: string},
          ) => Promise<vm.SyntheticModule>;
        },
      ) => SourceTextModuleLike;
    }
  ).SourceTextModule;
  /* c8 ignore next 3 -- SourceTextModule is absent only without --experimental-vm-modules, and Jest's own ESM loader depends on it, so the absence cannot be simulated inside the test process; the fallback it triggers is covered via attachSsrRoutes. */
  if (SourceTextModule === undefined) {
    throw new Error('vm.SourceTextModule unavailable');
  }
  const module = new SourceTextModule(code, {
    identifier: bundleUrl,
    initializeImportMeta: meta => {
      meta.url = bundleUrl;
    },
    importModuleDynamically: (specifier, referencer) =>
      wrapAsSyntheticModule(specifier, referencer.identifier),
  });
  await module.link(specifier =>
    wrapAsSyntheticModule(specifier, bundleUrl),
  );
  await module.evaluate();
  return module.namespace;
};

export const loadSsrBundle = async (
  bundlePath: string,
): Promise<SsrBundleModule> => {
  try {
    return await loadViaVmModule(bundlePath);
  } catch {
    // No --experimental-vm-modules (dev/test processes): fall back
    // to the native import. The renderer is identical; only the
    // loader footprint differs.
    return (await import(pathToFileURL(bundlePath).href)) as SsrBundleModule;
  }
};
