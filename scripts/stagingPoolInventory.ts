import {existsSync, readFileSync, renameSync, writeFileSync} from 'node:fs';

import type {StagingPool, StagingPoolFs, StagingSlot} from './stagingPool.ts';
import {createDefaultPool} from './stagingPool.ts';

export const defaultStagingPoolFs: StagingPoolFs = {
  readFileSync: (path, encoding) => readFileSync(path, encoding),
  writeFileSync: (path, data) => {
    writeFileSync(path, data);
  },
  renameSync: (from, to) => {
    renameSync(from, to);
  },
  existsSync: path => existsSync(path),
};

const normalizeSlot = (entry: unknown, index: number): StagingSlot => {
  if (typeof entry !== 'object' || entry === null) {
    throw new Error(`Invalid staging pool slot at index ${index}.`);
  }
  const record = entry as Record<string, unknown>;
  const slot = typeof record['slot'] === 'number' ? record['slot'] : index + 1;
  return {
    slot,
    app:
      typeof record['app'] === 'string'
        ? record['app']
        : `eciperay-stage-${slot}`,
    status: record['status'] === 'in_use' ? 'in_use' : 'free',
    branch: typeof record['branch'] === 'string' ? record['branch'] : null,
    pr: typeof record['pr'] === 'number' ? record['pr'] : null,
    claimed_at:
      typeof record['claimed_at'] === 'string' ? record['claimed_at'] : null,
  };
};

export const parseStagingPool = (raw: string): StagingPool => {
  const parsed = JSON.parse(raw) as unknown;
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Invalid staging pool inventory: expected an object.');
  }
  const slots = (parsed as Record<string, unknown>)['slots'];
  if (!Array.isArray(slots) || slots.length === 0) {
    throw new Error(
      'Invalid staging pool inventory: slots must be a non-empty array.',
    );
  }
  return {slots: slots.map((entry, index) => normalizeSlot(entry, index))};
};

export const loadStagingPool = (
  path: string,
  fs: StagingPoolFs = defaultStagingPoolFs,
): StagingPool => {
  if (!fs.existsSync(path)) {
    return createDefaultPool();
  }
  return parseStagingPool(fs.readFileSync(path, 'utf8'));
};

export const saveStagingPool = (
  path: string,
  pool: StagingPool,
  fs: StagingPoolFs = defaultStagingPoolFs,
): void => {
  const tmpPath = `${path}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(pool, null, 2)}\n`);
  fs.renameSync(tmpPath, path);
};
