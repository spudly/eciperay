/* eslint-disable test-colocation/exact-base-name -- this suite guards the shared i18n catalog split across the client, web, and app packages and exercises i18nDedupeCatalogs helpers; there is no single sibling source module named i18nCatalogs for it to colocate with (#858 tranche 51) */
// Catalog-split invariant for the shared core i18n catalog (#681): the .po
// files shipped in @eciperay/client and the two hosts must parse, and no
// msgid may be defined in more than one place — except a host variant, a
// msgid both hosts carry with a DIFFERENT msgstr (per-host copy for the same
// string id), which stays in both host catalogs on purpose.
const {readFileSync} = require('node:fs');
const {join} = require('node:path');

const root = join(__dirname, '..');

const loadModule = () => import('./i18nDedupeCatalogs.ts');

const readCatalog = (mod, relativePath) => mod.parsePo(readFileSync(join(root, relativePath), 'utf8'));

describe('shared core i18n catalogs (#681)', () => {
  it.each(['en-US', 'en-XA'])('keeps the %s split exact: core + hosts, no duplicates', async (locale) => {
    const mod = await loadModule();
    const catalogs = {
      core: readCatalog(mod, `packages/client/src/i18n/locales/${locale}/messages.po`),
      web: readCatalog(mod, `packages/web/src/i18n/locales/${locale}/messages.po`),
      app: readCatalog(mod, `packages/app/src/i18n/locales/${locale}/messages.po`),
    };
    expect(catalogs.core.entries.length).toBeGreaterThan(0);
    expect(mod.findCatalogViolations(catalogs)).toEqual([]);
  });

  it('parses entries and rejects unparseable blocks', async () => {
    const mod = await loadModule();
    const parsed = mod.parsePo('msgid ""\nmsgstr ""\n\nmsgid "a.b"\nmsgstr "Bee"\n');
    expect(parsed.entries).toEqual([{msgid: 'a.b', msgstr: 'Bee', block: 'msgid "a.b"\nmsgstr "Bee"'}]);
    expect(() => mod.parsePo('not a catalog')).toThrow('Unparseable .po block');
  });

  it('dedupes identically shared msgids into the core catalog', async () => {
    const mod = await loadModule();
    const catalog = (entries) => ({header: 'msgid ""\nmsgstr ""', entries});
    const entry = (msgid, msgstr) => ({msgid, msgstr, block: `msgid "${msgid}"\nmsgstr "${msgstr}"`});
    const result = mod.dedupeCatalogs({
      core: catalog([entry('core.only', 'Core')]),
      web: catalog([entry('shared.id', 'Same'), entry('variant.id', 'Web'), entry('core.only', 'Core')]),
      app: catalog([entry('shared.id', 'Same'), entry('variant.id', 'App')]),
    });
    expect(result.moved).toEqual(['shared.id']);
    expect(result.core.entries.map((e) => e.msgid)).toEqual(['core.only', 'shared.id']);
    expect(result.web.entries.map((e) => e.msgid)).toEqual(['variant.id']);
    expect(result.app.entries.map((e) => e.msgid)).toEqual(['variant.id']);
    expect(mod.findCatalogViolations(result)).toEqual([]);
  });

  it('builds the core and host catalog paths under a root', async () => {
    const mod = await loadModule();
    const paths = mod.catalogPaths('/repo');
    expect(paths.core('en-US')).toBe(
      join('/repo', 'packages/client/src/i18n/locales/en-US/messages.po'),
    );
    expect(paths.web('en-XA')).toBe(join('/repo', 'packages/web/src/i18n/locales/en-XA/messages.po'));
    expect(paths.app('en-US')).toBe(join('/repo', 'packages/app/src/i18n/locales/en-US/messages.po'));
    expect(mod.LOCALES).toEqual(['en-US', 'en-XA']);
  });

  it('reports core duplicates and identical host copies as violations', async () => {
    const mod = await loadModule();
    const catalog = (entries) => ({header: 'msgid ""\nmsgstr ""', entries});
    const entry = (msgid, msgstr) => ({msgid, msgstr, block: `msgid "${msgid}"\nmsgstr "${msgstr}"`});
    const violations = mod.findCatalogViolations({
      core: catalog([entry('core.dup', 'Core')]),
      web: catalog([entry('core.dup', 'Core'), entry('host.same', 'Same'), entry('variant.id', 'Web')]),
      app: catalog([
        entry('core.dup', 'Core'),
        entry('host.same', 'Same'),
        entry('variant.id', 'App'),
        entry('app.only', 'Only'),
      ]),
    });
    expect(violations).toEqual([
      'core.dup is in both the core catalog and the web catalog',
      'core.dup is in both the core catalog and the app catalog',
      'core.dup is identical in both host catalogs; it belongs in the core catalog',
      'host.same is identical in both host catalogs; it belongs in the core catalog',
    ]);
  });

  it('decodes po escapes, joins multiline strings, and defaults a missing msgstr', async () => {
    const mod = await loadModule();
    const parsed = mod.parsePo(
      'msgid ""\nmsgstr ""\n\n' +
        'msgid "a\\tb\\n\\"q\\" \\\\ \\x"\nmsgstr "one"\n\n' +
        'msgid "multi"\n"line"\nmsgstr "two"\n\n' +
        'msgid "no.str"',
    );
    expect(parsed.entries).toEqual([
      {
        msgid: 'a\tb\n"q" \\ x',
        msgstr: 'one',
        block: 'msgid "a\\tb\\n\\"q\\" \\\\ \\x"\nmsgstr "one"',
      },
      {msgid: 'multiline', msgstr: 'two', block: 'msgid "multi"\n"line"\nmsgstr "two"'},
      {msgid: 'no.str', msgstr: '', block: 'msgid "no.str"'},
    ]);
  });

  it('detects direct execution from argv', async () => {
    const mod = await loadModule();
    expect(mod.isDirectRun(['node', '/repo/scripts/i18nDedupeCatalogs.ts'], '/repo/scripts/i18nDedupeCatalogs.ts')).toBe(true);
    expect(mod.isDirectRun(['node', '/repo/scripts/other.ts'], '/repo/scripts/i18nDedupeCatalogs.ts')).toBe(false);
    expect(mod.isDirectRun(['node'], '/repo/scripts/i18nDedupeCatalogs.ts')).toBe(false);
    expect(mod.isDirectRun()).toBe(false);
  });

  it('runs the dedupe CLI over both locales, writing only changed catalogs', async () => {
    const mod = await loadModule();
    const paths = mod.catalogPaths('/repo');
    const poFile = (entries) =>
      `${['msgid ""\nmsgstr ""', ...entries.map(([msgid, msgstr]) => `msgid "${msgid}"\nmsgstr "${msgstr}"`)].join('\n\n')}\n`;
    const files = {
      [paths.core('en-US')]: poFile([['core.only', 'Core']]),
      [paths.web('en-US')]: poFile([
        ['shared.id', 'Same'],
        ['core.only', 'Core'],
      ]),
      [paths.app('en-US')]: poFile([['shared.id', 'Same']]),
      [paths.core('en-XA')]: poFile([['core.xa', 'Core']]),
      [paths.web('en-XA')]: poFile([['web.xa', 'Web']]),
      [paths.app('en-XA')]: poFile([['app.xa', 'App']]),
    };
    const writes = [];
    const fs = {
      readFileSync: (path) => {
        const value = files[path];
        if (value === undefined) throw new Error(`missing file: ${path}`);
        return value;
      },
      writeFileSync: (path, text) => {
        writes.push(path);
        files[path] = text;
      },
    };
    mod.runDedupeCatalogsCli('/repo', fs);
    expect(writes).toEqual([paths.core('en-US'), paths.web('en-US'), paths.app('en-US')]);
    expect(files[paths.core('en-US')]).toContain('shared.id');
    expect(files[paths.web('en-US')]).not.toContain('shared.id');
    expect(files[paths.web('en-US')]).not.toContain('core.only');
    expect(files[paths.app('en-US')]).not.toContain('shared.id');
    expect(files[paths.core('en-XA')]).toContain('core.xa');
  });

  it('runs the dedupe CLI with default arguments against the real catalogs', async () => {
    const mod = await loadModule();
    expect(() => mod.runDedupeCatalogsCli()).not.toThrow();
  });

  it('runs the CLI only on a direct run', async () => {
    const mod = await loadModule();
    const run = jest.fn();
    mod.maybeRunDedupeCatalogsCli(false, run);
    expect(run).not.toHaveBeenCalled();
    mod.maybeRunDedupeCatalogsCli(true, run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(() => mod.maybeRunDedupeCatalogsCli()).not.toThrow();
  });

  it('runs the real CLI through the default direct-run delegate', async () => {
    const mod = await loadModule();
    expect(() => mod.maybeRunDedupeCatalogsCli(true)).not.toThrow();
  });
});
