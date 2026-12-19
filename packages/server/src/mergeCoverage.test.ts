import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

import libCoverage from 'istanbul-lib-coverage';

import {
  isEmptyReport,
  mergeServerCoverage,
  sourceHasExecutableCode,
} from '../scripts/mergeCoverage.js';

const range = (line: number) => ({
  start: {line, column: 0},
  end: {line, column: 10},
});

// The placeholder jest emits for a collectCoverageFrom file no test
// loaded: one zero-hit statement per line and a single "(empty-report)"
// function spanning the file.
const emptyReportEntry = (path: string, lines: number) => {
  const statementMap: Record<string, unknown> = {};
  const s: Record<string, number> = {};
  for (let line = 1; line <= lines; line += 1) {
    statementMap[String(line - 1)] = range(line);
    s[String(line - 1)] = 0;
  }
  return {
    path,
    all: true,
    statementMap,
    fnMap: {
      '0': {
        name: '(empty-report)',
        decl: range(1),
        loc: range(1),
        line: 1,
      },
    },
    branchMap: {
      '0': {type: 'branch', loc: range(1), locations: [range(1)], line: 1},
    },
    s,
    f: {'0': 0},
    b: {'0': [0]},
  };
};

const coveredEntry = (path: string) => ({
  path,
  statementMap: {'0': range(1)},
  fnMap: {},
  branchMap: {},
  s: {'0': 1},
  f: {},
  b: {},
});

const writeShard = (
  root: string,
  shard: string,
  entries: Record<string, unknown>,
) => {
  const dir = join(root, shard);
  mkdirSync(dir, {recursive: true});
  writeFileSync(join(dir, 'coverage-final.json'), JSON.stringify(entries));
};

describe('sourceHasExecutableCode', () => {
  it('treats a type-only module as having no executable code', () => {
    const source = [
      'export type Per100g = {caloriesKcal: number | null};',
      'export type Provenance = "usda" | "off";',
      'export interface SourceRef {',
      '  id: string;',
      '}',
    ].join('\n');
    expect(sourceHasExecutableCode(source, 'types.ts')).toBe(false);
  });

  it('treats a declaration file as having no executable code', () => {
    const source = [
      'export type Props = {onPress: () => void};',
      'export declare function Page(props: Props): JSX.Element;',
    ].join('\n');
    expect(sourceHasExecutableCode(source, 'page.d.ts')).toBe(false);
  });

  it('detects executable code in a real module', () => {
    const source = 'export const double = (n: number): number => n * 2;';
    expect(sourceHasExecutableCode(source, 'double.ts')).toBe(true);
  });
});

describe('isEmptyReport', () => {
  it('recognizes placeholder entries and rejects real ones', () => {
    const placeholder = libCoverage.createFileCoverage(
      emptyReportEntry('/tmp/types.ts', 3) as libCoverage.FileCoverageData,
    );
    expect(isEmptyReport(placeholder)).toBe(true);

    const real = libCoverage.createFileCoverage(
      coveredEntry('/tmp/real.ts') as libCoverage.FileCoverageData,
    );
    expect(isEmptyReport(real)).toBe(false);
  });
});

describe('mergeServerCoverage', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'merge-coverage-'));
  });

  afterEach(() => {
    rmSync(root, {recursive: true, force: true});
  });

  it('errors when no shard coverage exists', () => {
    expect(mergeServerCoverage(root)).toEqual([
      'mergeCoverage: no coverage-final.json files found under coverage/*/',
    ]);
  });

  it('ignores a type-only file no shard loaded', () => {
    const typesPath = join(root, 'types.ts');
    writeFileSync(
      typesPath,
      'export type Only = {value: number};\n',
    );
    const realPath = join(root, 'real.ts');
    writeShard(root, 'shard-1', {
      [typesPath]: emptyReportEntry(typesPath, 1),
      [realPath]: coveredEntry(realPath),
    });

    expect(mergeServerCoverage(root)).toEqual([]);
  });

  it('still counts a placeholder for an untested executable file', () => {
    const realPath = join(root, 'untested.ts');
    writeFileSync(
      realPath,
      'export const double = (n: number): number => n * 2;\n',
    );
    writeShard(root, 'shard-1', {
      [realPath]: emptyReportEntry(realPath, 1),
    });

    const errors = mergeServerCoverage(root);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.join('\n')).toContain('Coverage threshold');
  });

  it('counts a placeholder whose source cannot be read', () => {
    const missingPath = join(root, 'missing.ts');
    writeShard(root, 'shard-1', {
      [missingPath]: emptyReportEntry(missingPath, 2),
    });

    const errors = mergeServerCoverage(root);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.join('\n')).toContain('Coverage threshold');
  });
});
