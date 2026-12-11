import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

import {
  claimStagingSlot,
  createDefaultPool,
  formatStagingPool,
  releaseStagingSlot,
  type StagingPool,
  type StagingPoolFs,
} from './stagingPool.ts';
import {
  loadStagingPool,
  parseStagingPool,
  saveStagingPool,
} from './stagingPoolInventory.ts';
import {
  isDirectRun,
  maybeRunStagingPoolCli,
  runStagingPoolCli,
} from './stagingPoolCli.ts';

const makeFs = (files: Record<string, string> = {}) => {
  const writes: [string, string][] = [];
  const renames: [string, string][] = [];
  const gone = new Set<string>();
  const fs: StagingPoolFs = {
    readFileSync: (path: string) => {
      const value = files[path];
      if (value === undefined) {
        throw new Error(`missing file: ${path}`);
      }
      return value;
    },
    writeFileSync: (path: string, data: string) => {
      writes.push([path, data]);
      gone.delete(path);
      files[path] = data;
    },
    renameSync: (from: string, to: string) => {
      renames.push([from, to]);
      files[to] = files[from] ?? '';
      gone.add(from);
    },
    existsSync: (path: string) => path in files && !gone.has(path),
  };
  return {files, fs, renames, writes};
};

const claimedPool = (): StagingPool =>
  claimStagingSlot(createDefaultPool(), {
    branch: 'feat/example',
    pr: 123,
    claimedAt: '2026-12-11T00:00:00.000Z',
    slot: 2,
  });

describe('createDefaultPool', () => {
  it('creates three free slots for the stage apps', () => {
    expect(createDefaultPool()).toEqual({
      slots: [
        {
          slot: 1,
          app: 'eciperay-stage-1',
          status: 'free',
          branch: null,
          pr: null,
          claimed_at: null,
        },
        {
          slot: 2,
          app: 'eciperay-stage-2',
          status: 'free',
          branch: null,
          pr: null,
          claimed_at: null,
        },
        {
          slot: 3,
          app: 'eciperay-stage-3',
          status: 'free',
          branch: null,
          pr: null,
          claimed_at: null,
        },
      ],
    });
  });
});

describe('parseStagingPool', () => {
  it('parses a full inventory', () => {
    const raw = JSON.stringify({
      slots: [
        {
          slot: 2,
          app: 'eciperay-stage-2',
          status: 'in_use',
          branch: 'feat/x',
          pr: 9,
          claimed_at: '2026-12-11T00:00:00.000Z',
        },
      ],
    });
    expect(parseStagingPool(raw)).toEqual({
      slots: [
        {
          slot: 2,
          app: 'eciperay-stage-2',
          status: 'in_use',
          branch: 'feat/x',
          pr: 9,
          claimed_at: '2026-12-11T00:00:00.000Z',
        },
      ],
    });
  });

  it('normalizes missing or mistyped slot fields', () => {
    expect(parseStagingPool(JSON.stringify({slots: [{}]}))).toEqual({
      slots: [
        {
          slot: 1,
          app: 'eciperay-stage-1',
          status: 'free',
          branch: null,
          pr: null,
          claimed_at: null,
        },
      ],
    });
    expect(
      parseStagingPool(JSON.stringify({slots: [{status: 'busy'}]})),
    ).toEqual({
      slots: [
        {
          slot: 1,
          app: 'eciperay-stage-1',
          status: 'free',
          branch: null,
          pr: null,
          claimed_at: null,
        },
      ],
    });
  });

  it('rejects non-object inventories', () => {
    expect(() => parseStagingPool('42')).toThrow('expected an object');
    expect(() => parseStagingPool('null')).toThrow('expected an object');
  });

  it('rejects inventories without a non-empty slots array', () => {
    expect(() => parseStagingPool('{}')).toThrow('non-empty array');
    expect(() => parseStagingPool('{"slots":"nope"}')).toThrow(
      'non-empty array',
    );
    expect(() => parseStagingPool('{"slots":[]}')).toThrow('non-empty array');
  });

  it('rejects non-object slot entries', () => {
    expect(() => parseStagingPool('{"slots":[42]}')).toThrow('index 0');
  });
});

describe('loadStagingPool and saveStagingPool', () => {
  it('returns the default pool when the inventory does not exist', () => {
    const {fs} = makeFs();
    expect(loadStagingPool('/pool.json', fs)).toEqual(createDefaultPool());
  });

  it('loads an existing inventory', () => {
    const pool = claimedPool();
    const {fs} = makeFs({'/pool.json': JSON.stringify(pool)});
    expect(loadStagingPool('/pool.json', fs)).toEqual(pool);
  });

  it('saves atomically through a temp file and rename', () => {
    const {files, fs, renames, writes} = makeFs();
    saveStagingPool('/pool.json', createDefaultPool(), fs);
    expect(writes).toEqual([
      ['/pool.json.tmp', `${JSON.stringify(createDefaultPool(), null, 2)}\n`],
    ]);
    expect(renames).toEqual([['/pool.json.tmp', '/pool.json']]);
    expect(files['/pool.json']).toBe(writes[0]?.[1]);
  });

  it('round-trips through the real filesystem by default', () => {
    const dir = mkdtempSync(join(tmpdir(), 'staging-pool-'));
    const path = join(dir, 'pool.json');
    try {
      saveStagingPool(path, claimedPool());
      expect(loadStagingPool(path)).toEqual(claimedPool());
    } finally {
      rmSync(dir, {recursive: true, force: true});
    }
  });
});

describe('claimStagingSlot', () => {
  it('claims the first free slot by default', () => {
    const pool = claimStagingSlot(createDefaultPool(), {
      branch: 'feat/a',
      pr: null,
      claimedAt: '2026-12-11T00:00:00.000Z',
    });
    expect(pool.slots[0]).toEqual({
      slot: 1,
      app: 'eciperay-stage-1',
      status: 'in_use',
      branch: 'feat/a',
      pr: null,
      claimed_at: '2026-12-11T00:00:00.000Z',
    });
    expect(pool.slots[1]?.status).toBe('free');
  });

  it('claims a requested slot', () => {
    expect(claimedPool().slots[1]?.status).toBe('in_use');
  });

  it('rejects an empty branch', () => {
    expect(() =>
      claimStagingSlot(createDefaultPool(), {
        branch: ' ',
        pr: null,
        claimedAt: 't',
      }),
    ).toThrow('requires a branch');
  });

  it('rejects an unknown slot', () => {
    expect(() =>
      claimStagingSlot(createDefaultPool(), {
        branch: 'feat/a',
        pr: null,
        claimedAt: 't',
        slot: 9,
      }),
    ).toThrow('Unknown staging slot: 9');
  });

  it('rejects a busy requested slot', () => {
    expect(() =>
      claimStagingSlot(claimedPool(), {
        branch: 'feat/b',
        pr: null,
        claimedAt: 't',
        slot: 2,
      }),
    ).toThrow('already in use');
  });

  it('rejects a claim when every slot is busy', () => {
    let pool = createDefaultPool();
    for (const slot of [1, 2, 3]) {
      pool = claimStagingSlot(pool, {
        branch: `feat/${slot}`,
        pr: null,
        claimedAt: 't',
        slot,
      });
    }
    expect(() =>
      claimStagingSlot(pool, {branch: 'feat/c', pr: null, claimedAt: 't'}),
    ).toThrow('No free staging slot');
  });
});

describe('releaseStagingSlot', () => {
  it('releases by slot', () => {
    const pool = releaseStagingSlot(claimedPool(), {slot: 2});
    expect(pool.slots[1]).toEqual({
      slot: 2,
      app: 'eciperay-stage-2',
      status: 'free',
      branch: null,
      pr: null,
      claimed_at: null,
    });
  });

  it('releases by app', () => {
    const pool = releaseStagingSlot(claimedPool(), {app: 'eciperay-stage-2'});
    expect(pool.slots[1]?.status).toBe('free');
  });

  it('requires a slot or an app', () => {
    expect(() => releaseStagingSlot(claimedPool(), {})).toThrow(
      'requires a slot or an app',
    );
  });

  it('rejects unknown slots and apps', () => {
    expect(() => releaseStagingSlot(claimedPool(), {slot: 9})).toThrow(
      'Unknown staging slot: 9',
    );
    expect(() => releaseStagingSlot(claimedPool(), {app: 'nope'})).toThrow(
      'Unknown staging app: nope',
    );
  });

  it('rejects releasing a free slot', () => {
    expect(() => releaseStagingSlot(createDefaultPool(), {slot: 1})).toThrow(
      'is not in use',
    );
  });
});

describe('formatStagingPool', () => {
  it('formats free and in-use slots, with and without a PR', () => {
    expect(formatStagingPool(createDefaultPool())).toContain(
      'slot 1 eciperay-stage-1 free',
    );
    expect(formatStagingPool(claimedPool())).toContain(
      'slot 2 eciperay-stage-2 in_use branch=feat/example PR #123 claimed_at=2026-12-11T00:00:00.000Z',
    );
    const noPr = claimStagingSlot(createDefaultPool(), {
      branch: 'feat/a',
      pr: null,
      claimedAt: 't',
    });
    expect(formatStagingPool(noPr)).toContain('no PR');
  });
});

const makeCliDeps = (files: Record<string, string> = {}) => {
  const mock = makeFs(files);
  const logs: string[] = [];
  const errors: string[] = [];
  const exits: number[] = [];
  return {
    ...mock,
    logs,
    errors,
    exits,
    deps: {
      fs: mock.fs,
      log: {
        log: (msg: string) => logs.push(msg),
        error: (msg: string) => errors.push(msg),
      },
      exit: (code: number) => exits.push(code),
      now: () => '2026-12-11T00:00:00.000Z',
      inventoryPath: '/pool.json',
    },
  };
};

describe('runStagingPoolCli', () => {
  it('init creates a missing inventory', () => {
    const {deps, files, logs} = makeCliDeps();
    runStagingPoolCli(['init'], deps);
    expect(logs.join('\n')).toContain('Created staging pool inventory');
    expect(JSON.parse(files['/pool.json'] ?? '')).toEqual(createDefaultPool());
  });

  it('init reports an existing inventory', () => {
    const {deps, logs} = makeCliDeps({'/pool.json': '{}'});
    runStagingPoolCli(['init'], deps);
    expect(logs.join('\n')).toContain('already exists');
  });

  it('list prints the pool', () => {
    const {deps, logs} = makeCliDeps();
    runStagingPoolCli(['list'], deps);
    expect(logs.join('\n')).toContain('eciperay-stage-1 free');
  });

  it('claim saves the claimed slot with branch, PR, and slot flags', () => {
    const {deps, files, logs} = makeCliDeps();
    runStagingPoolCli(
      ['claim', '--branch', 'feat/x', '--pr', '42', '--slot', '3'],
      deps,
    );
    expect(logs.join('\n')).toContain(
      'Claimed staging slot for branch feat/x.',
    );
    const saved = JSON.parse(files['/pool.json'] ?? '') as StagingPool;
    expect(saved.slots[2]).toEqual({
      slot: 3,
      app: 'eciperay-stage-3',
      status: 'in_use',
      branch: 'feat/x',
      pr: 42,
      claimed_at: '2026-12-11T00:00:00.000Z',
    });
  });

  it('claim without optional flags takes the first free slot and no PR', () => {
    const {deps, files} = makeCliDeps();
    runStagingPoolCli(['claim', '--branch', 'feat/y'], deps);
    const saved = JSON.parse(files['/pool.json'] ?? '') as StagingPool;
    expect(saved.slots[0]?.status).toBe('in_use');
    expect(saved.slots[0]?.pr).toBeNull();
  });

  it('claim requires --branch, including when the flag has no value', () => {
    const first = makeCliDeps();
    runStagingPoolCli(['claim'], first.deps);
    expect(first.exits).toEqual([1]);
    expect(first.errors.join('\n')).toContain('Claim requires --branch');
    const second = makeCliDeps();
    runStagingPoolCli(['claim', '--branch'], second.deps);
    expect(second.exits).toEqual([1]);
    expect(second.errors.join('\n')).toContain('Claim requires --branch');
  });

  it('claim rejects invalid --pr and --slot values', () => {
    const badPr = makeCliDeps();
    runStagingPoolCli(
      ['claim', '--branch', 'feat/x', '--pr', 'nope'],
      badPr.deps,
    );
    expect(badPr.exits).toEqual([1]);
    expect(badPr.errors.join('\n')).toContain(
      '--pr must be a positive integer',
    );
    const badSlot = makeCliDeps();
    runStagingPoolCli(
      ['claim', '--branch', 'feat/x', '--slot', '0'],
      badSlot.deps,
    );
    expect(badSlot.exits).toEqual([1]);
    expect(badSlot.errors.join('\n')).toContain(
      '--slot must be a positive integer',
    );
  });

  it('claim surfaces a full pool as an error', () => {
    let pool = createDefaultPool();
    for (const slot of [1, 2, 3]) {
      pool = claimStagingSlot(pool, {
        branch: `feat/${slot}`,
        pr: null,
        claimedAt: 't',
        slot,
      });
    }
    const {deps, errors, exits} = makeCliDeps({
      '/pool.json': JSON.stringify(pool),
    });
    runStagingPoolCli(['claim', '--branch', 'feat/z'], deps);
    expect(exits).toEqual([1]);
    expect(errors.join('\n')).toContain('No free staging slot');
  });

  it('release frees a slot by slot and by app', () => {
    const bySlot = makeCliDeps({'/pool.json': JSON.stringify(claimedPool())});
    runStagingPoolCli(['release', '--slot', '2'], bySlot.deps);
    expect(bySlot.logs.join('\n')).toContain('Released staging slot.');
    expect(
      (JSON.parse(bySlot.files['/pool.json'] ?? '') as StagingPool).slots[1]
        ?.status,
    ).toBe('free');
    const byApp = makeCliDeps({'/pool.json': JSON.stringify(claimedPool())});
    runStagingPoolCli(['release', '--app', 'eciperay-stage-2'], byApp.deps);
    expect(
      (JSON.parse(byApp.files['/pool.json'] ?? '') as StagingPool).slots[1]
        ?.status,
    ).toBe('free');
  });

  it('release without a slot or app errors', () => {
    const {deps, errors, exits} = makeCliDeps({
      '/pool.json': JSON.stringify(claimedPool()),
    });
    runStagingPoolCli(['release'], deps);
    expect(exits).toEqual([1]);
    expect(errors.join('\n')).toContain('requires a slot or an app');
  });

  it('rejects unknown commands and missing commands', () => {
    const unknown = makeCliDeps();
    runStagingPoolCli(['bogus'], unknown.deps);
    expect(unknown.exits).toEqual([1]);
    expect(unknown.errors.join('\n')).toContain('Usage:');
    const missing = makeCliDeps();
    runStagingPoolCli([], missing.deps);
    expect(missing.exits).toEqual([1]);
    const defaulted = makeCliDeps();
    runStagingPoolCli(undefined, defaulted.deps);
    expect(defaulted.exits).toEqual([1]);
  });

  it('reports non-Error failures as text', () => {
    const mock = makeFs({'/pool.json': '{}'});
    mock.fs.existsSync = () => {
      throw 'boom' as unknown as Error;
    };
    const errors: string[] = [];
    runStagingPoolCli(['list'], {
      fs: mock.fs,
      log: {log: jest.fn(), error: (msg: string) => errors.push(msg)},
      exit: jest.fn(),
      inventoryPath: '/pool.json',
    });
    expect(errors).toEqual(['boom']);
  });

  it('resolves the inventory path from --inventory and from the default', () => {
    const flagged = makeCliDeps();
    runStagingPoolCli(['list', '--inventory', '/flagged.json'], {
      ...flagged.deps,
      inventoryPath: undefined,
    });
    expect(flagged.logs.join('\n')).toContain('eciperay-stage-1 free');
    expect(flagged.files['/flagged.json']).toBeUndefined();
    const defaulted = makeCliDeps();
    runStagingPoolCli(['init'], {...defaulted.deps, inventoryPath: undefined});
    expect(defaulted.files['staging-pool.json']).toBeDefined();
  });

  it('runs with no deps at all for a read-only command', () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(jest.fn());
    try {
      expect(() => {
        runStagingPoolCli(['list']);
      }).not.toThrow();
    } finally {
      logSpy.mockRestore();
    }
  });

  it('uses the default exit wrapper when no exit is injected', () => {
    const exitSpy = jest
      .spyOn(process, 'exit')
      .mockImplementation(jest.fn() as never);
    const {deps, errors} = makeCliDeps();
    try {
      runStagingPoolCli(['bogus'], {
        fs: deps.fs,
        log: deps.log,
        inventoryPath: '/pool.json',
      });
      expect(errors.join('\n')).toContain('Usage:');
      expect(exitSpy).toHaveBeenCalledWith(1);
    } finally {
      exitSpy.mockRestore();
    }
  });

  it('uses the real filesystem, console, and clock by default', () => {
    const dir = mkdtempSync(join(tmpdir(), 'staging-pool-cli-'));
    const path = join(dir, 'pool.json');
    const logSpy = jest.spyOn(console, 'log').mockImplementation(jest.fn());
    try {
      runStagingPoolCli(['init'], {inventoryPath: path});
      runStagingPoolCli(['claim', '--branch', 'feat/default'], {
        inventoryPath: path,
      });
      const saved = JSON.parse(readFileSync(path, 'utf8')) as StagingPool;
      expect(saved.slots[0]?.status).toBe('in_use');
      expect(typeof saved.slots[0]?.claimed_at).toBe('string');
    } finally {
      logSpy.mockRestore();
      rmSync(dir, {recursive: true, force: true});
    }
  });
});

describe('isDirectRun', () => {
  it('detects direct execution from argv', () => {
    expect(
      isDirectRun(
        ['node', '/repo/scripts/stagingPool.ts'],
        '/repo/scripts/stagingPool.ts',
      ),
    ).toBe(true);
    expect(isDirectRun([], '/repo/scripts/stagingPool.ts')).toBe(false);
    expect(
      isDirectRun(['node', '/other.ts'], '/repo/scripts/stagingPool.ts'),
    ).toBe(false);
  });
});

describe('maybeRunStagingPoolCli', () => {
  it('skips the CLI when not a direct run', () => {
    expect(() => {
      maybeRunStagingPoolCli(false);
    }).not.toThrow();
  });

  it('runs the CLI when direct run is true', () => {
    const run = jest.fn();
    maybeRunStagingPoolCli(true, run);
    expect(run).toHaveBeenCalled();
  });

  it('does not run by default under the test runner', () => {
    expect(isDirectRun()).toBe(false);
    expect(() => {
      maybeRunStagingPoolCli();
    }).not.toThrow();
  });

  it('runs the default CLI entrypoint when invoked directly', () => {
    // Keep the default entrypoint read-only: `list` against a missing
    // inventory prints the default pool and writes nothing. The exit
    // spy keeps any failure exit from killing the test worker.
    const originalArgv = process.argv;
    const dir = mkdtempSync(join(tmpdir(), 'staging-pool-entry-'));
    const exitSpy = jest
      .spyOn(process, 'exit')
      .mockImplementation(jest.fn() as never);
    const logSpy = jest.spyOn(console, 'log').mockImplementation(jest.fn());
    process.argv = [
      ...originalArgv.slice(0, 2),
      'list',
      '--inventory',
      join(dir, 'pool.json'),
    ];
    try {
      expect(() => {
        maybeRunStagingPoolCli(true);
      }).not.toThrow();
    } finally {
      process.argv = originalArgv;
      exitSpy.mockRestore();
      logSpy.mockRestore();
      rmSync(dir, {recursive: true, force: true});
    }
  });
});
