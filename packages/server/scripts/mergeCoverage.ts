import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

import {transformSync} from '@swc/core';
import libCoverage from 'istanbul-lib-coverage';
import libReport from 'istanbul-lib-report';
import reports from 'istanbul-reports';

type CoverageSummary = Record<
  string,
  {
    lines: {pct: number};
    branches: {pct: number};
    functions: {pct: number};
    statements: {pct: number};
  }
>;

const thresholds = {
  lines: 100,
  branches: 100,
  functions: 100,
  statements: 100,
} as const;

// A file no shard loaded keeps the placeholder entry jest generates for
// collectCoverageFrom: `all: true` plus a single "(empty-report)" function
// whose statement map spans every source line, so each line counts as
// uncovered. That is only a real coverage gap when the file actually
// contains executable code.
export const isEmptyReport = (coverage: libCoverage.FileCoverage): boolean =>
  (coverage.toJSON() as {all?: boolean}).all === true;

// Type declarations erase at compile time, so a type-only module compiles
// to nothing but comments; anything left after compiling and stripping
// comments is executable code a placeholder entry must keep counting.
export const sourceHasExecutableCode = (
  source: string,
  filename: string,
): boolean => {
  const {code} = transformSync(source, {
    jsc: {
      parser: {syntax: 'typescript', tsx: filename.endsWith('.tsx')},
    },
    module: {type: 'es6'},
  });
  const withoutComments = code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    // The empty-module marker swc emits for a file with no runtime exports.
    .replace(/\bexport\s*\{\s*\}\s*;?/g, '');
  return withoutComments.trim().length > 0;
};

export const mergeServerCoverage = (coverageRoot: string): string[] => {
  const errors: string[] = [];
  const map = libCoverage.createCoverageMap({});

  for (const entry of readdirSync(coverageRoot, {withFileTypes: true})) {
    if (!entry.isDirectory()) {
      continue;
    }
    const coverageFile = join(coverageRoot, entry.name, 'coverage-final.json');
    if (!existsSync(coverageFile)) {
      continue;
    }
    map.merge(
      JSON.parse(readFileSync(coverageFile, 'utf8')) as libCoverage.CoverageMap,
    );
  }

  if (map.files().length === 0) {
    errors.push(
      'mergeCoverage: no coverage-final.json files found under coverage/*/',
    );
    return errors;
  }

  // Drop placeholder entries for files that compile to no executable code
  // (type-only modules, .d.ts declarations): their lines are not coverable.
  // A placeholder whose source cannot be read or does compile to code
  // stays, so a genuinely untested file still fails the thresholds.
  map.filter((file) => {
    if (!isEmptyReport(map.fileCoverageFor(file))) {
      return true;
    }
    try {
      return sourceHasExecutableCode(readFileSync(file, 'utf8'), file);
    } catch {
      return true;
    }
  });

  const mergedDir = join(coverageRoot, 'merged');
  const context = libReport.createContext({dir: mergedDir, coverageMap: map});

  reports.create('json-summary', {}).execute(context);
  reports.create('text-summary', {}).execute(context);

  const summary = JSON.parse(
    readFileSync(join(mergedDir, 'coverage-summary.json'), 'utf8'),
  ) as CoverageSummary;

  const total = summary['total'];
  if (!total) {
    errors.push('mergeCoverage: coverage summary missing total row');
    return errors;
  }

  for (const [key, min] of Object.entries(thresholds) as [
    keyof typeof thresholds,
    number,
  ][]) {
    if (total[key].pct < min) {
      errors.push(
        `Coverage threshold for ${key} (${min}%) not met: ${total[key].pct}%`,
      );
    }
  }

  return errors;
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

export const runMergeCoverageCli = (): void => {
  const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
  const errors = mergeServerCoverage(join(root, 'coverage'));
  if (errors.length > 0) {
    throw new Error(errors.join('\n'));
  }
};

export const maybeRunMergeCoverageCli = (
  directRun: boolean = isDirectRun(),
  run: () => void = runMergeCoverageCli,
): void => {
  if (directRun) {
    run();
  }
};

maybeRunMergeCoverageCli();
