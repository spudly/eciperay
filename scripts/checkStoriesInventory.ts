// Stories-coverage ratchet for React component modules (#1128, mirroring
// design-system #1032).
//
// Every React component module must have a colocated Storybook story
// (`<Module>.stories.tsx`, or a variant such as `<Module>.banners.stories.tsx`).
// This gate enumerates component modules and fails when a colocated story is
// missing — except for the modules listed in the explicit allowlist
// (scripts/storiesInventoryAllowlist.json), which records the gaps that
// existed when the gate landed (2026-12-16 inventory: 151 component modules,
// 34 with stories, 117 allowlisted gaps). Backfill tranches shrink the
// allowlist; the gate goes fully strict when it empties. An allowlist entry
// for a module that now has a story (or no longer exists) is stale and also
// fails, so the allowlist can only shrink.
//
// A component module is a `.tsx` source file in scope (packages/client/src;
// packages/web/src/components and packages/web/src/pages; packages/app/src
// components, screens, hosts, navigation and context) that exports a value
// and renders JSX of its own. Pure type-only modules and pure re-export
// modules export no local value, and modules that render no JSX of their
// own (hooks, logic and pass-through modules) contain no JSX — all three
// are exempt by construction. Test, story and test-utility files are out of
// scope. Run via root `check:stories-inventory` and CI.

import {readFileSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const SOURCE_ROOTS = [
  'packages/client/src',
  'packages/web/src',
  'packages/app/src',
] as const;

const SCOPED_PREFIXES = [
  'packages/client/src/',
  'packages/web/src/components/',
  'packages/web/src/pages/',
  'packages/app/src/components/',
  'packages/app/src/screens/',
  'packages/app/src/hosts/',
  'packages/app/src/navigation/',
  'packages/app/src/context/',
] as const;

const EXCLUDED_SEGMENTS = ['/test/', '/__tests__/', '/stories/'] as const;

/** Whether a repo-relative source path is in the inventory's scope. */
export const isScopedPath = (path: string): boolean =>
  SCOPED_PREFIXES.some((prefix) => path.startsWith(prefix)) &&
  !EXCLUDED_SEGMENTS.some((segment) => path.includes(segment));

const JSX_TAG_PATTERN = /<([A-Za-z][A-Za-z0-9.]*)[\s/>]/g;

/**
 * Whether the source renders JSX of its own. A tag must not be preceded by
 * an identifier character, `$`, `_` or `.` — those are TypeScript generics
 * (`Set<string>`), not JSX. Fragments count.
 */
export const rendersJsx = (text: string): boolean => {
  if (text.includes('<>') || text.includes('</>')) {
    return true;
  }
  for (const match of text.matchAll(JSX_TAG_PATTERN)) {
    const before = text[match.index - 1];
    if (
      before === undefined ||
      !/[A-Za-z0-9_$]/.test(before)
    ) {
      return true;
    }
  }
  return false;
};

const VALUE_EXPORT_PATTERNS = [
  /\bexport\s+(?:async\s+)?(?:const|let|var|function|class)\b/,
  /\bexport\s+default\b/,
  /\bexport\s*\{[^}]*\}(?!\s*from)/,
];

/**
 * Whether the module exports a local value. Pure re-export modules
 * (`export {X} from '...'`) and pure type-only modules do not.
 */
export const exportsValue = (text: string): boolean =>
  VALUE_EXPORT_PATTERNS.some((pattern) => pattern.test(text));

/** Whether a file is a React component module under the rule above. */
export const isComponentModule = (path: string, text: string): boolean =>
  path.endsWith('.tsx') &&
  !path.includes('.test.') &&
  !path.includes('.stories.') &&
  isScopedPath(path) &&
  rendersJsx(text) &&
  exportsValue(text);

/** Whether a colocated story (`<base>.stories.tsx` or a variant) exists. */
export const hasColocatedStory = (
  modulePath: string,
  allPaths: ReadonlySet<string>,
): boolean => {
  const base = modulePath.slice(0, -'.tsx'.length);
  for (const candidate of allPaths) {
    if (
      candidate === `${base}.stories.tsx` ||
      (candidate.startsWith(`${base}.`) &&
        candidate.endsWith('.stories.tsx'))
    ) {
      return true;
    }
  }
  return false;
};

export type InventoryModule = {
  path: string;
  hasStory: boolean;
};

/**
 * The component-module inventory over a map of repo-relative `.tsx` paths
 * to their source text, sorted by path.
 */
export const buildInventory = (
  files: ReadonlyMap<string, string>,
): InventoryModule[] => {
  const allPaths = new Set(files.keys());
  const modules: InventoryModule[] = [];
  for (const [path, text] of files) {
    if (isComponentModule(path, text)) {
      modules.push({path, hasStory: hasColocatedStory(path, allPaths)});
    }
  }
  return modules.sort((a, b) => a.path.localeCompare(b.path));
};

export type InventoryCheck = {
  missing: string[];
  staleAllowlist: string[];
};

/**
 * Ratchet verdict: component modules missing a story that are not on the
 * allowlist, and allowlist entries that no longer name a gap (the module
 * gained a story or is gone) — both sorted.
 */
export const checkInventory = (
  modules: readonly InventoryModule[],
  allowlist: readonly string[],
): InventoryCheck => {
  const allowed = new Set(allowlist);
  const gaps = new Set(
    modules.filter((mod) => !mod.hasStory).map((mod) => mod.path),
  );
  return {
    missing: [...gaps].filter((path) => !allowed.has(path)).sort(),
    staleAllowlist: [...allowed].filter((path) => !gaps.has(path)).sort(),
  };
};

export type CheckStoriesInventoryFs = {
  readFileSync: typeof readFileSync;
  readdirSync: typeof readdirSync;
};

export const ALLOWLIST_PATH = 'scripts/storiesInventoryAllowlist.json';

export const runCheckStoriesInventoryCli = (
  root: string = join(dirname(fileURLToPath(import.meta.url)), '..'),
  fs: CheckStoriesInventoryFs = {readFileSync, readdirSync},
): void => {
  const files = new Map<string, string>();
  for (const sourceRoot of SOURCE_ROOTS) {
    const dir = join(root, sourceRoot);
    for (const file of fs.readdirSync(dir, {recursive: true})) {
      const name = String(file);
      if (name.endsWith('.tsx')) {
        const path = `${sourceRoot}/${name.split('\\').join('/')}`;
        files.set(path, fs.readFileSync(join(dir, name), 'utf8'));
      }
    }
  }
  const modules = buildInventory(files);
  const allowlist = JSON.parse(
    fs.readFileSync(join(root, ALLOWLIST_PATH), 'utf8'),
  ) as string[];
  const {missing, staleAllowlist} = checkInventory(modules, allowlist);
  if (missing.length > 0 || staleAllowlist.length > 0) {
    const sections: string[] = [];
    if (missing.length > 0) {
      sections.push(
        `Component modules missing a colocated story (add a *.stories.tsx beside the module, or — for a gap that predates this gate — the module belongs on the #1128 backfill queue, not in a new allowlist entry):\n${missing.join('\n')}`,
      );
    }
    if (staleAllowlist.length > 0) {
      sections.push(
        `Stale entries in ${ALLOWLIST_PATH} (the module has a story or no longer exists — remove the entry; the allowlist only shrinks):\n${staleAllowlist.join('\n')}`,
      );
    }
    throw new Error(sections.join('\n\n'));
  }
  const withStories = modules.filter((mod) => mod.hasStory).length;
  console.log(
    `Stories inventory: ${modules.length} component modules, ${withStories} with colocated stories, ${modules.length - withStories} allowlisted gaps.`,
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

export const maybeRunCheckStoriesInventoryCli = (
  directRun: boolean = isDirectRun(),
  run: () => void = runCheckStoriesInventoryCli,
): void => {
  if (directRun) {
    run();
  }
};

maybeRunCheckStoriesInventoryCli();
