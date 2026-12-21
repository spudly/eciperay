import {
  classifyChangedArea,
  diffedChangedArea,
  formatGithubOutput,
  isDirectRun,
  isFinalizationHead,
  isTestOnlyFile,
  maybeRunDiscoverChangedAreaCli,
  runDiscoverChangedAreaCli,
} from './discoverChangedArea.ts';

const ALL_TRUE = {
  runVisualWeb: true,
  runVisualRn: true,
  runE2e: true,
  runReviewApp: true,
};

const ALL_FALSE = {
  runVisualWeb: false,
  runVisualRn: false,
  runE2e: false,
  runReviewApp: false,
};

describe('isTestOnlyFile', () => {
  it('flags unit test and spec files', () => {
    expect(isTestOnlyFile('packages/server/src/a.test.ts')).toBe(true);
    expect(isTestOnlyFile('packages/web/src/a.test.tsx')).toBe(true);
    expect(isTestOnlyFile('packages/web/src/a.spec.ts')).toBe(true);
  });

  it('flags files under a test directory', () => {
    expect(isTestOnlyFile('packages/server/src/test/responseBody.ts')).toBe(
      true,
    );
    expect(isTestOnlyFile('test/jest.setup.cjs')).toBe(true);
  });

  it('never flags stories files', () => {
    expect(isTestOnlyFile('packages/web/src/a.stories.tsx')).toBe(false);
    expect(isTestOnlyFile('packages/web/src/test/a.stories.tsx')).toBe(false);
  });

  it('never flags Playwright specs', () => {
    expect(isTestOnlyFile('packages/web/e2e/recipes.spec.ts')).toBe(false);
    expect(isTestOnlyFile('packages/web/e2e-live/auth.spec.ts')).toBe(false);
  });

  it('does not flag plain source files', () => {
    expect(isTestOnlyFile('packages/web/src/a.ts')).toBe(false);
  });
});

describe('isFinalizationHead', () => {
  it('flags changeset-release and release heads', () => {
    expect(isFinalizationHead('changeset-release/master')).toBe(true);
    expect(isFinalizationHead('release/1.38.0')).toBe(true);
  });

  it('does not flag other or missing heads', () => {
    expect(isFinalizationHead('feat/something')).toBe(false);
    expect(isFinalizationHead()).toBe(false);
  });
});

describe('classifyChangedArea', () => {
  it('runs everything for a finalization head', () => {
    expect(classifyChangedArea(['README.md'], 'release/1.38.0')).toEqual(
      ALL_TRUE,
    );
    expect(
      classifyChangedArea(
        ['packages/server/src/a.test.ts'],
        'changeset-release/master',
      ),
    ).toEqual(ALL_TRUE);
  });

  it('skips everything for an empty diff', () => {
    expect(classifyChangedArea([])).toEqual(ALL_FALSE);
  });

  it('runs everything when workflows, actions, or github scripts change', () => {
    expect(classifyChangedArea(['.github/workflows/ci.yml'])).toEqual(ALL_TRUE);
    expect(
      classifyChangedArea(['.github/actions/ci-setup/action.yml']),
    ).toEqual(ALL_TRUE);
    expect(
      classifyChangedArea([
        '.github/scripts/disable-posthog-upload.init.gradle',
      ]),
    ).toEqual(ALL_TRUE);
  });

  it('runs everything on a root manifest or lockfile change', () => {
    expect(classifyChangedArea(['package.json'])).toEqual(ALL_TRUE);
    expect(classifyChangedArea(['package-lock.json'])).toEqual(ALL_TRUE);
  });

  it('runs everything for deployment-input-only diffs', () => {
    expect(classifyChangedArea(['Dockerfile'])).toEqual(ALL_TRUE);
    expect(classifyChangedArea(['fly.toml'])).toEqual(ALL_TRUE);
  });

  it('skips everything for a docs-only diff', () => {
    expect(classifyChangedArea(['README.md', 'docs/guide.md'])).toEqual(
      ALL_FALSE,
    );
  });

  it('skips everything for a test-only diff', () => {
    expect(
      classifyChangedArea([
        'packages/server/src/a.test.ts',
        'packages/web/src/test/helper.ts',
      ]),
    ).toEqual(ALL_FALSE);
  });

  it('skips everything for a server-only diff', () => {
    expect(classifyChangedArea(['packages/server/src/index.ts'])).toEqual(
      ALL_FALSE,
    );
  });

  it('skips everything for server files mixed with tests and docs', () => {
    expect(
      classifyChangedArea([
        'packages/server/src/index.ts',
        'packages/server/src/a.test.ts',
        'README.md',
      ]),
    ).toEqual(ALL_FALSE);
  });

  it('runs everything for web, client, and app changes', () => {
    expect(classifyChangedArea(['packages/web/src/a.tsx'])).toEqual(ALL_TRUE);
    expect(classifyChangedArea(['packages/client/src/a.ts'])).toEqual(ALL_TRUE);
    expect(classifyChangedArea(['packages/app/src/a.tsx'])).toEqual(ALL_TRUE);
  });

  it('runs everything for a stories change', () => {
    expect(classifyChangedArea(['packages/web/src/a.stories.tsx'])).toEqual(
      ALL_TRUE,
    );
  });

  it('runs everything for a Playwright spec change', () => {
    expect(classifyChangedArea(['packages/web/e2e/recipes.spec.ts'])).toEqual(
      ALL_TRUE,
    );
  });

  it('runs everything for scripts and other unmapped changes', () => {
    expect(classifyChangedArea(['scripts/foo.ts'])).toEqual(ALL_TRUE);
    expect(classifyChangedArea(['turbo.json'])).toEqual(ALL_TRUE);
  });

  it('runs everything when a renderable file mixes with tests', () => {
    expect(
      classifyChangedArea([
        'packages/web/src/a.tsx',
        'packages/server/src/a.test.ts',
      ]),
    ).toEqual(ALL_TRUE);
  });
});

describe('formatGithubOutput', () => {
  it('emits the four named outputs', () => {
    expect(formatGithubOutput(ALL_TRUE)).toBe(
      'run-visual-web=true\nrun-visual-rn=true\nrun-e2e=true\nrun-review-app=true\n',
    );
    expect(formatGithubOutput(ALL_FALSE)).toContain('run-e2e=false\n');
  });
});

describe('diffedChangedArea', () => {
  it('classifies the diff on success', () => {
    const execSync = jest
      .fn()
      .mockReturnValue('packages/server/src/a.test.ts\0');
    const result = diffedChangedArea({
      root: '/repo',
      base: 'origin/master',
      deps: {execSync},
      headRef: 'feat/x',
    });
    expect(result).toEqual(ALL_FALSE);
  });

  it('falls back to the full suite when the diff fails', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(jest.fn());
    const execSync = jest.fn().mockImplementation(() => {
      throw new Error('no base');
    });
    const result = diffedChangedArea({
      root: '/repo',
      base: 'origin/master',
      deps: {execSync},
    });
    expect(result).toEqual(ALL_TRUE);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});

describe('runDiscoverChangedAreaCli', () => {
  const githubOutput = process.env['GITHUB_OUTPUT'];

  beforeEach(() => {
    delete process.env['GITHUB_OUTPUT'];
  });

  afterEach(() => {
    if (githubOutput === undefined) {
      delete process.env['GITHUB_OUTPUT'];
    } else {
      process.env['GITHUB_OUTPUT'] = githubOutput;
    }
  });

  it('falls back to the full suite without a base', () => {
    const stdoutSpy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    runDiscoverChangedAreaCli({execSync: jest.fn()}, ['node', 'script'], {});
    const output = stdoutSpy.mock.calls.map(call => String(call[0])).join('');
    expect(output).toContain('run-visual-web=true');
    stdoutSpy.mockRestore();
  });

  it('diffs against the base when --base is passed', () => {
    const stdoutSpy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    const execSync = jest
      .fn()
      .mockReturnValue('packages/server/src/index.ts\0');
    runDiscoverChangedAreaCli(
      {execSync},
      ['node', 'script', '--base', 'origin/master'],
      {GITHUB_HEAD_REF: 'feat/x'},
    );
    const output = stdoutSpy.mock.calls.map(call => String(call[0])).join('');
    expect(execSync).toHaveBeenCalledWith(
      expect.stringContaining('origin/master..HEAD'),
      expect.anything(),
    );
    expect(output).toContain('run-review-app=false');
    stdoutSpy.mockRestore();
  });
});

describe('isDirectRun', () => {
  it('returns false without an argv entry', () => {
    expect(isDirectRun([], '/module.ts')).toBe(false);
    expect(isDirectRun(['node'], '/module.ts')).toBe(false);
  });

  it('returns false when argv names another module', () => {
    expect(isDirectRun(['node', '/other.ts'], '/module.ts')).toBe(false);
  });

  it('returns true when argv matches the module path', () => {
    expect(isDirectRun(['node', '/module.ts'], '/module.ts')).toBe(true);
  });
});

describe('maybeRunDiscoverChangedAreaCli', () => {
  it('runs the cli when invoked directly', () => {
    const run = jest.fn();
    maybeRunDiscoverChangedAreaCli(true, run);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('skips the cli when imported', () => {
    const run = jest.fn();
    maybeRunDiscoverChangedAreaCli(false, run);
    expect(run).not.toHaveBeenCalled();
  });
});
