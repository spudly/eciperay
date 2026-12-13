// Catalog-coverage gate for the Lingui catalogs (#965).
//
// The admin landing page shipped strings never extracted into any catalog:
// Lingui fell back to raw messages and logged "Uncompiled message detected"
// on every load, unnoticed by CI. Extract-and-diff cannot catch that —
// extraction marks the shared core catalog obsolete (its include covers no
// source; ids live in @eciperay/client and both hosts — see
// packages/client/src/i18n/README.md). This gate checks every explicit
// id in source is in a catalog it loads (core+web, core+app, or
// core+either host for client). Run via root `check:i18n-catalogs` and CI.

import {readFileSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

import {catalogPaths, LOCALES, parsePo} from './i18nDedupeCatalogs.ts';

const SOURCE_DIRS = {
  web: 'packages/web/src',
  app: 'packages/app/src',
  client: 'packages/client/src',
} as const;

export type SourcePackage = keyof typeof SOURCE_DIRS;

const ID_PATTERNS = [
  /\bid:\s*'([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+)'/g,
  /\bi18n\._\(\s*'([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+)'/g,
];

/** Extract the explicit Lingui message ids referenced in one source file. */
export const extractSourceIds = (text: string): string[] => {
  const ids = new Set<string>();
  for (const pattern of ID_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const id = match[1];
      if (id) {
        ids.add(id);
      }
    }
  }
  return [...ids];
};

/** The msgids a parsed .po catalog defines. */
export const catalogIds = (poText: string): string[] =>
  parsePo(poText).entries.map((entry) => entry.msgid);

export type CatalogCheckInput = {
  referenced: Record<SourcePackage, string[]>;
  catalogs: Record<'core' | SourcePackage, string[]>;
};

/**
 * Ids referenced by a package but missing from every catalog it loads.
 * Returns one "<package>: <id>" string per miss, sorted.
 */
export const findMissingCatalogIds = ({
  referenced,
  catalogs,
}: CatalogCheckInput): string[] => {
  const core = new Set(catalogs.core);
  const available: Record<SourcePackage, Set<string>> = {
    web: new Set([...core, ...catalogs.web]),
    app: new Set([...core, ...catalogs.app]),
    client: new Set([...core, ...catalogs.web, ...catalogs.app]),
  };
  const missing: string[] = [];
  for (const pkg of Object.keys(SOURCE_DIRS) as SourcePackage[]) {
    for (const id of referenced[pkg]) {
      if (!available[pkg].has(id)) {
        missing.push(`${pkg}: ${id}`);
      }
    }
  }
  return missing.sort();
};

export type CheckI18nCatalogsFs = {
  readFileSync: typeof readFileSync;
  readdirSync: typeof readdirSync;
};

export const runCheckI18nCatalogsCli = (
  root: string = join(dirname(fileURLToPath(import.meta.url)), '..'),
  fs: CheckI18nCatalogsFs = {readFileSync, readdirSync},
): void => {
  const referenced: Record<SourcePackage, Set<string>> = {
    web: new Set(),
    app: new Set(),
    client: new Set(),
  };
  for (const pkg of Object.keys(SOURCE_DIRS) as SourcePackage[]) {
    const dir = join(root, SOURCE_DIRS[pkg]);
    for (const file of fs.readdirSync(dir, {recursive: true})) {
      const name = String(file);
      if (
        (name.endsWith('.ts') || name.endsWith('.tsx')) &&
        !name.includes('.test.')
      ) {
        for (const id of extractSourceIds(
          fs.readFileSync(join(dir, name), 'utf8'),
        )) {
          referenced[pkg].add(id);
        }
      }
    }
  }
  const paths = catalogPaths(root);
  const missing: string[] = [];
  for (const locale of LOCALES) {
    const catalogs = {
      core: catalogIds(fs.readFileSync(paths.core(locale), 'utf8')),
      web: catalogIds(fs.readFileSync(paths.web(locale), 'utf8')),
      app: catalogIds(fs.readFileSync(paths.app(locale), 'utf8')),
      // Client has no catalog of its own: its ids live in the core or
      // either host catalog (see findMissingCatalogIds).
      client: [],
    };
    for (const miss of findMissingCatalogIds({
      referenced: {
        web: [...referenced.web],
        app: [...referenced.app],
        client: [...referenced.client],
      },
      catalogs,
    })) {
      missing.push(`${locale}: ${miss}`);
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `Lingui ids referenced in source but missing from the catalogs:\n${missing.join('\n')}\nRun i18n:extract in the owning package and commit the catalog updates.`,
    );
  }
  console.log(
    'All Lingui ids referenced in source are present in the catalogs.',
  );
};

export const isDirectRun = (
  argv: string[] = process.argv,
  modulePath: string = fileURLToPath(import.meta.url),
): boolean => {
  const entry = argv[1];
  if (!entry) {
    return false;
  }
  return modulePath === entry;
};

export const maybeRunCheckI18nCatalogsCli = (
  directRun: boolean = isDirectRun(),
  run: () => void = runCheckI18nCatalogsCli,
): void => {
  if (directRun) {
    run();
  }
};

maybeRunCheckI18nCatalogsCli();
