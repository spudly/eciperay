import {
  findLockfileVersionMismatches,
  findRootVersionMismatch,
  findLockfileWorkspaceVersionMismatches,
  formatLockfileVersionMismatches,
  readWorkspaceVersions,
  setPackageJsonVersion,
  readGroupVersion,
  syncLockfileVersions,
  syncLockfileWorkspaceVersions,
  syncRootVersionToGroupVersion,
  type SyncFs,
} from './syncPackageVersions.ts';

const makeFs = (files: Record<string, string>): SyncFs => ({
  readFileSync: (path: string) => {
    const value = files[path];
    if (value === undefined) {
      throw new Error(`missing file: ${path}`);
    }
    return value;
  },
  writeFileSync: (path: string, data: string) => {
    files[path] = data;
  },
});

describe('setPackageJsonVersion', () => {
  test('updates version field', () => {
    const files = {
      '/pkg/package.json': JSON.stringify({name: 'demo', version: '0.0.0'}),
    };
    const fs = makeFs(files);
    setPackageJsonVersion('/pkg/package.json', '1.2.3', fs);
    expect(JSON.parse(files['/pkg/package.json'])).toEqual({
      name: 'demo',
      version: '1.2.3',
    });
  });

  test('adds the version field when absent', () => {
    const files = {'/pkg/package.json': JSON.stringify({name: 'demo'})};
    const fs = makeFs(files);
    setPackageJsonVersion('/pkg/package.json', '2.0.0', fs);
    expect(JSON.parse(files['/pkg/package.json'])).toEqual({
      name: 'demo',
      version: '2.0.0',
    });
  });
});

const makeRepoFiles = (
  lockVersion: string,
  appLockVersion: string,
): Record<string, string> => ({
  '/repo/package.json': JSON.stringify({
    name: 'demo',
    version: '1.0.0',
    workspaces: ['packages/app'],
  }),
  '/repo/packages/app/package.json': JSON.stringify({
    name: '@demo/app',
    version: '2.0.0',
  }),
  '/repo/package-lock.json': JSON.stringify(
    {
      name: 'demo',
      version: lockVersion,
      packages: {
        '': {name: 'demo', version: lockVersion},
        'packages/app': {name: '@demo/app', version: appLockVersion},
        'node_modules/left-pad': {version: '1.3.0'},
      },
    },
    null,
    2,
  ),
});

describe('readWorkspaceVersions', () => {
  test('reads the root and workspace manifest versions', () => {
    const fs = makeFs(makeRepoFiles('1.0.0', '2.0.0'));
    expect(readWorkspaceVersions('/repo', fs)).toEqual({
      '': '1.0.0',
      'packages/app': '2.0.0',
    });
  });

  test('throws when a workspace manifest has no version', () => {
    const files = makeRepoFiles('1.0.0', '2.0.0');
    files['/repo/packages/app/package.json'] = JSON.stringify({
      name: '@demo/app',
    });
    expect(() => readWorkspaceVersions('/repo', makeFs(files))).toThrow(
      'Expected a string version in packages/app/package.json',
    );
  });

  test('throws when a workspace manifest version is an empty string', () => {
    const files = makeRepoFiles('1.0.0', '2.0.0');
    files['/repo/packages/app/package.json'] = JSON.stringify({
      name: '@demo/app',
      version: '',
    });
    expect(() => readWorkspaceVersions('/repo', makeFs(files))).toThrow(
      'Expected a string version in packages/app/package.json',
    );
  });

  test('throws when the root manifest has no version', () => {
    const files = makeRepoFiles('1.0.0', '2.0.0');
    files['/repo/package.json'] = JSON.stringify({
      name: 'demo',
      workspaces: ['packages/app'],
    });
    expect(() => readWorkspaceVersions('/repo', makeFs(files))).toThrow(
      'Expected a string version in package.json',
    );
  });

  test('throws when the root manifest version is an empty string', () => {
    const files = makeRepoFiles('1.0.0', '2.0.0');
    files['/repo/package.json'] = JSON.stringify({
      name: 'demo',
      version: '',
      workspaces: ['packages/app'],
    });
    expect(() => readWorkspaceVersions('/repo', makeFs(files))).toThrow(
      'Expected a string version in package.json',
    );
  });

  test('ignores a non-array workspaces field in the root manifest', () => {
    const files = makeRepoFiles('1.0.0', '2.0.0');
    files['/repo/package.json'] = JSON.stringify({
      name: 'demo',
      version: '1.0.0',
      workspaces: 'packages/app',
    });
    expect(readWorkspaceVersions('/repo', makeFs(files))).toEqual({
      '': '1.0.0',
    });
  });

  test('filters non-string entries out of the workspaces list', () => {
    const files = makeRepoFiles('1.0.0', '2.0.0');
    files['/repo/package.json'] = JSON.stringify({
      name: 'demo',
      version: '1.0.0',
      workspaces: ['packages/app', 42, null],
    });
    expect(readWorkspaceVersions('/repo', makeFs(files))).toEqual({
      '': '1.0.0',
      'packages/app': '2.0.0',
    });
  });
});

describe('syncLockfileWorkspaceVersions', () => {
  test('stamps stale root and workspace entries from the manifests', () => {
    const files = makeRepoFiles('0.9.0', '1.9.0');
    const fixed = syncLockfileWorkspaceVersions('/repo', makeFs(files));
    expect(fixed).toHaveLength(3);
    const lock = JSON.parse(files['/repo/package-lock.json'] ?? '') as {
      version: string;
      packages: Record<string, {version: string}>;
    };
    expect(lock.version).toBe('1.0.0');
    expect(lock.packages[''].version).toBe('1.0.0');
    expect(lock.packages['packages/app'].version).toBe('2.0.0');
    // Non-workspace entries are never touched.
    expect(lock.packages['node_modules/left-pad'].version).toBe('1.3.0');
  });

  test('is idempotent: an already-synced lockfile is not rewritten', () => {
    const files = makeRepoFiles('1.0.0', '2.0.0');
    const before = files['/repo/package-lock.json'];
    const fixed = syncLockfileWorkspaceVersions('/repo', makeFs(files));
    expect(fixed).toEqual([]);
    expect(files['/repo/package-lock.json']).toBe(before);
  });

  test('throws when a workspace entry is missing from the lockfile', () => {
    const files = makeRepoFiles('1.0.0', '2.0.0');
    const lock = JSON.parse(files['/repo/package-lock.json'] ?? '') as {
      version: string;
      packages: Record<string, {version: string}>;
    };
    delete lock.packages['packages/app'];
    files['/repo/package-lock.json'] = JSON.stringify(lock, null, 2);
    expect(() => syncLockfileWorkspaceVersions('/repo', makeFs(files))).toThrow(
      'missing workspace entries: packages/app',
    );
  });
});

describe('findLockfileVersionMismatches', () => {
  test('reports stale entries and passes a synced lockfile', () => {
    const files = makeRepoFiles('0.9.0', '2.0.0');
    const fs = makeFs(files);
    const mismatches = findLockfileWorkspaceVersionMismatches('/repo', fs);
    expect(mismatches).toEqual([
      {
        entry: '(lockfile version)',
        lockfileVersion: '0.9.0',
        manifestVersion: '1.0.0',
      },
      {entry: '', lockfileVersion: '0.9.0', manifestVersion: '1.0.0'},
    ]);
    expect(
      findLockfileVersionMismatches(
        {version: '1.0.0', packages: {'': {version: '1.0.0'}}},
        {'': '1.0.0'},
      ),
    ).toEqual([]);
  });

  test('syncLockfileVersions returns the mismatches it fixed', () => {
    const lock = {version: '0.9.0', packages: {'': {version: '0.9.0'}}};
    const fixed = syncLockfileVersions(lock, {'': '1.0.0'});
    expect(fixed).toHaveLength(2);
    expect(lock.version).toBe('1.0.0');
    expect(lock.packages[''].version).toBe('1.0.0');
  });

  test('reports the lockfile version mismatch against an empty manifest version when the root entry is absent', () => {
    const mismatches = findLockfileVersionMismatches(
      {version: '0.9.0', packages: {}},
      {'packages/app': '2.0.0'},
    );
    expect(mismatches).toContainEqual({
      entry: '(lockfile version)',
      lockfileVersion: '0.9.0',
      manifestVersion: '',
    });
  });

  test('syncLockfileVersions names the root entry when the lockfile has no packages map', () => {
    expect(() =>
      syncLockfileVersions({version: '0.9.0'}, {'': '1.0.0'}),
    ).toThrow('missing workspace entries: (root)');
  });
});

describe('formatLockfileVersionMismatches', () => {
  test('renders the root entry and missing lockfile versions', () => {
    const text = formatLockfileVersionMismatches([
      {entry: '', lockfileVersion: undefined, manifestVersion: '1.0.0'},
      {
        entry: 'packages/app',
        lockfileVersion: '1.9.0',
        manifestVersion: '2.0.0',
      },
    ]);
    expect(text).toContain(
      '(root): lockfile has (missing), manifest has 1.0.0',
    );
    expect(text).toContain(
      'packages/app: lockfile has 1.9.0, manifest has 2.0.0',
    );
  });
});

describe('findRootVersionMismatch', () => {
  const repoFiles = (rootVersion: unknown): Record<string, string> => ({
    '/repo/package.json': JSON.stringify({
      name: 'demo',
      ...(rootVersion === undefined ? {} : {version: rootVersion}),
    }),
    '/repo/packages/app/package.json': JSON.stringify({
      name: '@eciperay/app',
      version: '1.34.0',
    }),
  });

  test('returns null when the root version matches the group version', () => {
    const fs = makeFs(repoFiles('1.34.0'));
    expect(findRootVersionMismatch('/repo', fs)).toBeNull();
  });

  test('reports both versions when the root version differs', () => {
    const fs = makeFs(repoFiles('1.33.0'));
    expect(findRootVersionMismatch('/repo', fs)).toEqual({
      rootVersion: '1.33.0',
      groupVersion: '1.34.0',
    });
  });

  test('throws when the root version is missing', () => {
    const fs = makeFs(repoFiles());
    expect(() => findRootVersionMismatch('/repo', fs)).toThrow(
      'Expected a string version in package.json',
    );
  });

  test('throws when the root version is empty', () => {
    const fs = makeFs(repoFiles(''));
    expect(() => findRootVersionMismatch('/repo', fs)).toThrow(
      'Expected a string version in package.json',
    );
  });
});

describe('syncRootVersionToGroupVersion', () => {
  test('syncs the root manifest and lockfile root entries to the app version', () => {
    const files: Record<string, string> = {
      '/repo/package.json': JSON.stringify({name: 'demo', version: '1.33.0'}),
      '/repo/packages/app/package.json': JSON.stringify({
        name: '@eciperay/app',
        version: '1.34.0',
      }),
      '/repo/package-lock.json': JSON.stringify({
        version: '1.33.0',
        packages: {'': {version: '1.33.0'}},
      }),
    };
    const fs = makeFs(files);
    expect(readGroupVersion('/repo', fs)).toBe('1.34.0');
    expect(syncRootVersionToGroupVersion('/repo', fs)).toBe('1.34.0');
    expect(
      (JSON.parse(files['/repo/package.json']) as {version: string}).version,
    ).toBe('1.34.0');
    const lock = JSON.parse(files['/repo/package-lock.json']) as {
      version: string;
      packages: Record<string, {version: string}>;
    };
    expect(lock.version).toBe('1.34.0');
    expect(lock.packages[''].version).toBe('1.34.0');
  });

  test('throws when the app version is missing', () => {
    const fs = makeFs({
      '/repo/packages/app/package.json': JSON.stringify({name: 'app'}),
    });
    expect(() => readGroupVersion('/repo', fs)).toThrow(
      'Expected a string version in packages/app/package.json',
    );
  });
});
