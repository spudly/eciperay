// Catalog-coverage gate (#965): every explicit Lingui id referenced in
// source must exist in a catalog the referencing package loads.
const {join} = require('node:path');

const loadModule = () => import('./checkI18nCatalogs.ts');

describe('Lingui catalog coverage (#965)', () => {
  it('extracts explicit ids from both call shapes, deduped', async () => {
    const mod = await loadModule();
    const ids = mod.extractSourceIds(
      "i18n._({id: 'admin.title', message: 'Admin'})\n" +
        "i18n._('spike.recipeCount', {count})\n" +
        "i18n._({id: 'admin.title', message: 'Admin'})\n" +
        "const other = {id: 'not-dotted'};\n",
    );
    expect(ids).toEqual(['admin.title', 'spike.recipeCount']);
    expect(mod.extractSourceIds('no ids here')).toEqual([]);
  });

  it('reads the msgids a catalog defines', async () => {
    const mod = await loadModule();
    expect(
      mod.catalogIds('msgid ""\nmsgstr ""\n\nmsgid "a.b"\nmsgstr "Bee"\n'),
    ).toEqual(['a.b']);
  });

  it('flags ids missing from the catalogs a package loads', async () => {
    const mod = await loadModule();
    const missing = mod.findMissingCatalogIds({
      referenced: {
        web: ['admin.title', 'web.only'],
        app: ['app.only', 'shared.id'],
        client: ['client.host', 'client.missing'],
      },
      catalogs: {
        core: ['shared.id'],
        web: ['admin.title', 'client.host'],
        app: ['app.only'],
      },
    });
    expect(missing).toEqual(['client: client.missing', 'web: web.only']);
    expect(
      mod.findMissingCatalogIds({
        referenced: {web: [], app: [], client: []},
        catalogs: {core: [], web: [], app: []},
      }),
    ).toEqual([]);
  });

  it('detects direct execution from argv', async () => {
    const mod = await loadModule();
    expect(
      mod.isDirectRun(
        ['node', '/repo/scripts/checkI18nCatalogs.ts'],
        '/repo/scripts/checkI18nCatalogs.ts',
      ),
    ).toBe(true);
    expect(
      mod.isDirectRun(
        ['node', '/repo/scripts/other.ts'],
        '/repo/scripts/checkI18nCatalogs.ts',
      ),
    ).toBe(false);
    expect(mod.isDirectRun(['node'], '/repo/scripts/checkI18nCatalogs.ts')).toBe(
      false,
    );
    expect(mod.isDirectRun()).toBe(false);
  });

  it('runs the CLI over fake catalogs and sources, passing when covered', async () => {
    const mod = await loadModule();
    const dedupe = await import('./i18nDedupeCatalogs.ts');
    const paths = dedupe.catalogPaths('/repo');
    const poFile = (entries) =>
      `${['msgid ""\nmsgstr ""', ...entries.map((id) => `msgid "${id}"\nmsgstr "X"`)].join('\n\n')}\n`;
    const files = {};
    for (const locale of ['en-US', 'en-XA']) {
      files[paths.core(locale)] = poFile(['shared.id']);
      files[paths.web(locale)] = poFile(['admin.title']);
      files[paths.app(locale)] = poFile([]);
    }
    const dirs = {
      [join('/repo', 'packages/web/src')]: ['AdminPage.tsx', 'x.test.ts', 'notes.md'],
      [join('/repo', 'packages/app/src')]: ['empty.ts'],
      [join('/repo', 'packages/client/src')]: ['builders.ts'],
    };
    files[join('/repo', 'packages/web/src', 'AdminPage.tsx')] =
      "i18n._({id: 'admin.title', message: 'Admin'})";
    files[join('/repo', 'packages/web/src', 'x.test.ts')] =
      "i18n._({id: 'test.only', message: 'T'})";
    files[join('/repo', 'packages/app/src', 'empty.ts')] = 'export {};';
    files[join('/repo', 'packages/client/src', 'builders.ts')] =
      "i18n._('shared.id')";
    const fs = {
      readFileSync: (path) => {
        const value = files[path];
        if (value === undefined) throw new Error(`missing file: ${path}`);
        return value;
      },
      readdirSync: (dir) => dirs[dir] ?? [],
    };
    expect(() => mod.runCheckI18nCatalogsCli('/repo', fs)).not.toThrow();
    files[join('/repo', 'packages/web/src', 'AdminPage.tsx')] =
      "i18n._({id: 'admin.missing', message: 'Nope'})";
    expect(() => mod.runCheckI18nCatalogsCli('/repo', fs)).toThrow(
      'web: admin.missing',
    );
  });

  it('runs the dedupe CLI with default arguments against the real catalogs', async () => {
    const mod = await loadModule();
    expect(() => mod.runCheckI18nCatalogsCli()).not.toThrow();
  });

  it('runs the CLI only on a direct run', async () => {
    const mod = await loadModule();
    const run = jest.fn();
    mod.maybeRunCheckI18nCatalogsCli(false, run);
    expect(run).not.toHaveBeenCalled();
    mod.maybeRunCheckI18nCatalogsCli(true, run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(() => mod.maybeRunCheckI18nCatalogsCli()).not.toThrow();
  });

  it('runs the real CLI through the default direct-run delegate', async () => {
    const mod = await loadModule();
    expect(() => mod.maybeRunCheckI18nCatalogsCli(true)).not.toThrow();
  });
});
