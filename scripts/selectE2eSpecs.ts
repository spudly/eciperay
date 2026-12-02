import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

import {
  getChangedFiles,
  resolveBase,
  writeOutput,
  createDefaultExecDeps,
  type ExecDeps,
} from './affectedFiles.ts';
import {
  AREA_MAPPINGS,
  FAIL_OPEN_PREFIXES,
  FULL_BOTH_PATTERNS,
} from './selectE2eSpecsMappings.ts';

/**
 * Change-scoped spec selection for the Playwright e2e suites (issue #439).
 *
 * The e2e workflow used to run both suites in full on every PR that touched
 * packages/web, packages/client, or the lockfile. This selector maps the PR's
 * changed files to the specs that cover them, per suite:
 *
 * - A changed file inside a suite's directory selects that whole suite (specs,
 *   fixtures, and helpers are shared within a suite).
 * - A changed file matching an area mapping selects that area's specs.
 * - Shared web plumbing (entry point, router, app shell), suite-wide plumbing
 *   (Playwright configs, web package manifest, this selector), and shared root
 *   configuration (base tsconfig, turbo, dependency patches) select both suites
 *   in full.
 * - Anything else under packages/web, packages/client, or packages/server that
 *   matches no mapping selects BOTH suites in full (fail-open: a mapping gap
 *   costs time, never coverage).
 * - Files outside those trees (docs, other packages, root config that the
 *   workflow's path filter does not trigger on) select nothing.
 *
 * Full runs stay available: workflow_dispatch and the weekly schedule run with
 * --all semantics (see runSelectE2eSpecsCli), so a mapping gap also surfaces as
 * a scheduled failure instead of a silent miss.
 */

export type SuiteSelection = {
  /** Spec paths relative to packages/web, or 'all' for the full suite. */
  mocked: string[] | 'all';
  live: string[] | 'all';
};

export const MOCKED_SPECS = [
  'e2e/meal-plans.spec.ts',
  'e2e/mobile-web.spec.ts',
  'e2e/profile.spec.ts',
  'e2e/recipes.spec.ts',
  'e2e/signed-out.spec.ts',
] as const;

export const LIVE_SPECS = [
  'e2e-live/auth.spec.ts',
  'e2e-live/cook-log.spec.ts',
  'e2e-live/imports.spec.ts',
  'e2e-live/meal-plans.spec.ts',
  'e2e-live/public.spec.ts',
  'e2e-live/recipes.spec.ts',
  'e2e-live/sharing.spec.ts',
  'e2e-live/sign-out.spec.ts',
] as const;

const globToRegExp = (glob: string): RegExp => {
  const escaped = glob
    .split('**')
    .map(part =>
      part
        .split('*')
        .map(segment => segment.replaceAll(/[.+^${}()|[\]\\]/gu, String.raw`\$&`))
        .join('[^/]*'),
    )
    .join('.*');
  return new RegExp(`^${escaped}$`, 'u');
};

const matchesAny = (file: string, patterns: string[]): boolean =>
  patterns.some(pattern => globToRegExp(pattern).test(file));

const isTestOnlyFile = (file: string): boolean =>
  /\.test\.(ts|tsx)$/u.test(file) || file.includes('/test/');

export const selectE2eSpecs = (changedFiles: string[]): SuiteSelection => {
  const mocked = new Set<string>();
  const live = new Set<string>();
  let mockedAll = false;
  let liveAll = false;

  for (const file of changedFiles) {
    if (file.endsWith('.md')) {
      continue;
    }
    if (file.startsWith('packages/web/e2e-live/')) {
      liveAll = true;
      continue;
    }
    if (file.startsWith('packages/web/e2e/')) {
      mockedAll = true;
      continue;
    }
    if (matchesAny(file, FULL_BOTH_PATTERNS)) {
      mockedAll = true;
      liveAll = true;
      continue;
    }
    // Unit/component test files never change e2e behavior on their own.
    if (isTestOnlyFile(file)) {
      continue;
    }
    let mapped = false;
    for (const area of AREA_MAPPINGS) {
      if (matchesAny(file, area.patterns)) {
        mapped = true;
        for (const spec of area.mocked) mocked.add(spec);
        for (const spec of area.live) live.add(spec);
      }
    }
    if (!mapped && FAIL_OPEN_PREFIXES.some(prefix => file.startsWith(prefix))) {
      mockedAll = true;
      liveAll = true;
    }
  }

  return {
    mocked: mockedAll ? 'all' : [...mocked].sort(),
    live: liveAll ? 'all' : [...live].sort(),
  };
};

/**
 * GitHub Actions outputs: `mocked-specs` / `live-specs` hold the spec args for
 * `playwright test` (empty = skip the suite), and `mocked-run` / `live-run` are
 * 'true' when the suite has anything to run. A full suite is an empty arg list
 * with run=true (playwright runs its whole testDir).
 */
export const formatGithubOutput = (selection: SuiteSelection): string => {
  const lines: string[] = [];
  const suites = [
    ['mocked', selection.mocked],
    ['live', selection.live],
  ] as const;
  for (const [name, specs] of suites) {
    if (specs === 'all') {
      lines.push(`${name}-specs=`, `${name}-run=true`);
    } else if (specs.length > 0) {
      lines.push(`${name}-specs=${specs.join(' ')}`, `${name}-run=true`);
    } else {
      lines.push(`${name}-specs=`, `${name}-run=false`);
    }
  }
  return `${lines.join('\n')}\n`;
};

export const runSelectE2eSpecsCli = (
  deps: ExecDeps = createDefaultExecDeps(),
  argv: string[] = process.argv,
  env: NodeJS.ProcessEnv = process.env,
): void => {
  const root = join(new URL('..', import.meta.url).pathname);
  const {base, all} = resolveBase(argv, env);
  // Non-PR events (workflow_dispatch, schedule, local runs without a base)
  // resolve to the full suites — coverage can never silently drop.
  const selection: SuiteSelection =
    all || !base
      ? {mocked: 'all', live: 'all'}
      : selectE2eSpecs(getChangedFiles(root, base, deps.execSync));
  writeOutput(formatGithubOutput(selection));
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

export const maybeRunSelectE2eSpecsCli = (
  directRun: boolean = isDirectRun(),
  run: () => void = runSelectE2eSpecsCli,
): void => {
  if (directRun) {
    run();
  }
};

maybeRunSelectE2eSpecsCli();
