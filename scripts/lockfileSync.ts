import {readFileSync} from 'node:fs';
import {join} from 'node:path';

import {versionSatisfiesSpec} from './lockfileSyncSatisfies.ts';
import type {SyncFs} from './syncPackageVersions.ts';

export {
  parseVersionParts,
  prereleaseIdentifiers,
} from './lockfileSyncVersion.ts';
export {versionSatisfiesSpec} from './lockfileSyncSatisfies.ts';
export {
  type DependencyOverrideMismatch,
  findTestExcludeOverrideMismatches,
  formatDependencyOverrideMismatches,
} from './lockfileSyncOverrides.ts';

// Issue #445: Dependabot PR #222 raised the posthog specs in the workspace
// manifests but left the nested resolved versions in package-lock.json
// stale (posthog-node 5.56.1 under a ^5.57.0 spec, posthog-js 1.438.11
// under ^1.438.19). Routine `npm ci` does not enforce range satisfaction
// for those nested entries, so the desync survived green CI until a cold
// workspace-scoped install validated the tree. This module checks that
// every direct dependency of every workspace resolves, through npm's
// node_modules lookup from that workspace, to a locked version that
// satisfies the manifest spec.

export type LockfileSyncMismatch = {
  workspace: string;
  dependency: string;
  spec: string;
  lockfileVersion: string | undefined;
};

type ManifestShape = {
  workspaces?: unknown;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
};

type LockfilePackages = Record<
  string,
  {version?: string; link?: boolean} | undefined
>;

// npm alias specs ('npm:<name>@<range>') install the target package under
// the manifest's own dependency name, so the lockfile entry lives under
// that name while the version must satisfy the range after the last '@'.
// Returns the embedded range, or null when the spec is not an alias or
// carries no range (a bare 'npm:<name>' means the latest tag, which this
// check does not judge — the same stance as a bare dist-tag spec).
export const aliasSpecRange = (spec: string): string | null => {
  if (!spec.startsWith('npm:')) {
    return null;
  }
  const target = spec.slice('npm:'.length);
  const at = target.lastIndexOf('@');
  if (at <= 0 || at === target.length - 1) {
    return null;
  }
  return target.slice(at + 1);
};

// npm resolves a dependency of the workspace at `workspacePath` by walking
// from that workspace's own node_modules up through each ancestor's
// node_modules to the repo root — the nested per-workspace entries are
// exactly where #222's staleness lived.
export const resolutionCandidates = (
  workspacePath: string,
  dependency: string,
): string[] => {
  const candidates: string[] = [];
  let dir = workspacePath;
  for (;;) {
    candidates.push(
      dir === ''
        ? `node_modules/${dependency}`
        : `${dir}/node_modules/${dependency}`,
    );
    if (dir === '') {
      return candidates;
    }
    dir = dir.split('/').slice(0, -1).join('/');
  }
};

export const findLockfileDependencyMismatches = (
  root: string,
  fs?: Pick<SyncFs, 'readFileSync'>,
): LockfileSyncMismatch[] => {
  const fsImpl = fs ?? {readFileSync};
  const rootManifest = JSON.parse(
    fsImpl.readFileSync(join(root, 'package.json'), 'utf8'),
  ) as ManifestShape;
  const workspaces = Array.isArray(rootManifest.workspaces)
    ? rootManifest.workspaces.filter(
        (entry): entry is string => typeof entry === 'string',
      )
    : [];
  const lock = JSON.parse(
    fsImpl.readFileSync(join(root, 'package-lock.json'), 'utf8'),
  ) as {packages?: LockfilePackages};
  const packages: LockfilePackages = lock.packages ?? {};

  const mismatches: LockfileSyncMismatch[] = [];
  for (const workspace of ['', ...workspaces]) {
    const manifest = (
      workspace === ''
        ? rootManifest
        : (JSON.parse(
            fsImpl.readFileSync(join(root, workspace, 'package.json'), 'utf8'),
          ) as ManifestShape)
    );
    const directDeps = {
      ...manifest.dependencies,
      ...manifest.devDependencies,
      ...manifest.optionalDependencies,
    };
    for (const [dependency, spec] of Object.entries(directDeps)) {
      // Only registry semver specs are checkable; workspace-internal and
      // non-registry specs (file:, link:, URLs) resolve outside the
      // lockfile's version map.
      if (/^(workspace|file|link|git|https?):/.test(spec)) {
        continue;
      }
      const entry = resolutionCandidates(workspace, dependency)
        .map(candidate => packages[candidate])
        .find(candidate => candidate !== undefined);
      if (entry?.link === true) {
        // Workspace-internal dependency: the lockfile entry links to the
        // workspace package itself, whose version the manifests own.
        continue;
      }
      const lockfileVersion = entry?.version;
      // Alias specs resolve under the manifest's dependency name (already
      // the lookup key above) but are judged against the embedded range.
      const judgedSpec = aliasSpecRange(spec) ?? spec;
      if (
        lockfileVersion === undefined ||
        !versionSatisfiesSpec(lockfileVersion, judgedSpec)
      ) {
        mismatches.push({workspace, dependency, spec, lockfileVersion});
      }
    }
  }
  return mismatches;
};

export const formatLockfileDependencyMismatches = (
  mismatches: LockfileSyncMismatch[],
): string =>
  mismatches
    .map(mismatch => {
      const workspace = mismatch.workspace || '(root)';
      const lockfileVersion = mismatch.lockfileVersion ?? '(missing)';
      return `  ${workspace}: ${mismatch.dependency} spec ${mismatch.spec}, lockfile has ${lockfileVersion}`;
    })
    .join('\n');
