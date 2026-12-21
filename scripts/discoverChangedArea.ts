import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  createDefaultExecDeps,
  getChangedFiles,
  isIgnoredFile,
  resolveBase,
  writeOutput,
  type ExecDeps,
} from './affectedFiles.ts';

/**
 * Changed-area classification for the expensive visual/e2e/review workflows
 * (#1331): Chromatic web, Chromatic RN, Playwright, and the Fly review app. One
 * shared verdict, exposed as four named outputs so a future per-workflow rule
 * can diverge without a new classifier.
 *
 * Fail-open at every step: anything the classifier does not positively
 * recognise as unrenderable returns "run everything" — a false run costs
 * wall-clock, a false skip silently removes a visual check.
 */

export type ChangedAreaResult = {
  runVisualWeb: boolean;
  runVisualRn: boolean;
  runE2e: boolean;
  runReviewApp: boolean;
};

const changedAreaResult = (run: boolean): ChangedAreaResult => ({
  runVisualWeb: run,
  runVisualRn: run,
  runE2e: run,
  runReviewApp: run,
});

// Files that change how the workflows themselves execute: a broken
// filter must never hide itself, so a self-touch forces a full run.
// Checked before isIgnoredFile, which ignores all of .github/.
const SELF_TOUCH_PREFIXES = [
  '.github/workflows/',
  '.github/actions/',
  '.github/scripts/',
];

const PLAYWRIGHT_SPEC_PREFIX = 'packages/web/e2e';

// Deployment inputs are exempt from affectedFiles' ignore policy:
// the Dockerfile builds the review app and fly.toml configures it,
// so a diff touching only one of them must still deploy (before
// #1331 the review job admitted such PRs).
const isDeploymentInputFile = (relPath: string): boolean =>
  relPath === 'Dockerfile' || relPath === 'fly.toml';

const isEffectiveFile = (relPath: string): boolean =>
  !isIgnoredFile(relPath) || isDeploymentInputFile(relPath);

export const isTestOnlyFile = (relPath: string): boolean => {
  // Stories are the Chromatic input — never test-only, even though
  // they sit next to tests.
  if (relPath.includes('.stories.')) {
    return false;
  }
  // Playwright specs are the e2e suite itself, not unit tests.
  if (relPath.startsWith(PLAYWRIGHT_SPEC_PREFIX)) {
    return false;
  }
  if (/\.(?:test|spec)\.(?:ts|tsx)$/u.test(relPath)) {
    return true;
  }
  return relPath.includes('/test/') || relPath.startsWith('test/');
};

export const isFinalizationHead = (headRef?: string): boolean =>
  headRef?.startsWith('changeset-release/') === true ||
  headRef?.startsWith('release/') === true;

const isSelfTouchFile = (relPath: string): boolean =>
  SELF_TOUCH_PREFIXES.some(prefix => relPath.startsWith(prefix));

// Conservative @spudly/ui rule (Stephen, #1331): a path-only
// classifier cannot see which dependency changed, so any root
// manifest/lockfile change runs the full suite.
const isRootManifestFile = (relPath: string): boolean =>
  relPath === 'package.json' || relPath === 'package-lock.json';

export const classifyChangedArea = (
  changedFiles: string[],
  headRef?: string,
): ChangedAreaResult => {
  // Finalization PRs are the release's visual check: their diffs are
  // mostly version/CHANGELOG files that would otherwise skip it.
  if (isFinalizationHead(headRef)) {
    return changedAreaResult(true);
  }
  if (changedFiles.length === 0) {
    return changedAreaResult(false);
  }
  if (changedFiles.some(file => isSelfTouchFile(file))) {
    return changedAreaResult(true);
  }
  if (changedFiles.some(file => isRootManifestFile(file))) {
    return changedAreaResult(true);
  }
  const effective = changedFiles.filter(file => isEffectiveFile(file));
  if (effective.length === 0) {
    return changedAreaResult(false);
  }
  if (effective.every(file => isTestOnlyFile(file))) {
    return changedAreaResult(false);
  }
  const nonTest = effective.filter(file => !isTestOnlyFile(file));
  if (nonTest.every(file => file.startsWith('packages/server/'))) {
    return changedAreaResult(false);
  }
  return changedAreaResult(true);
};

export const formatGithubOutput = (result: ChangedAreaResult): string =>
  `run-visual-web=${result.runVisualWeb}\n` +
  `run-visual-rn=${result.runVisualRn}\n` +
  `run-e2e=${result.runE2e}\n` +
  `run-review-app=${result.runReviewApp}\n`;

export type DiffedChangedAreaInput = {
  root: string;
  base: string;
  deps: ExecDeps;
  headRef?: string;
};

export const diffedChangedArea = ({
  root,
  base,
  deps,
  headRef,
}: DiffedChangedAreaInput): ChangedAreaResult => {
  try {
    const changedFiles = getChangedFiles(root, base, deps.execSync);
    return classifyChangedArea(changedFiles, headRef);
  } catch {
    console.warn(
      `discover-changed-area: could not diff against ${base}; falling back to full suite`,
    );
    return changedAreaResult(true);
  }
};

export const runDiscoverChangedAreaCli = (
  deps: ExecDeps = createDefaultExecDeps(),
  argv: string[] = process.argv,
  env: NodeJS.ProcessEnv = process.env,
): void => {
  const root = join(new URL('..', import.meta.url).pathname);
  const {base, all} = resolveBase(argv, env);
  const headRef = env['GITHUB_HEAD_REF'];
  // No base (master pushes, workflow_dispatch, schedule, local runs)
  // resolves to the full suite — coverage can never silently drop.
  const result =
    all || !base
      ? changedAreaResult(true)
      : diffedChangedArea({root, base, deps, headRef});
  writeOutput(formatGithubOutput(result));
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

export const maybeRunDiscoverChangedAreaCli = (
  directRun: boolean = isDirectRun(),
  run: () => void = runDiscoverChangedAreaCli,
): void => {
  if (directRun) {
    run();
  }
};

maybeRunDiscoverChangedAreaCli();
