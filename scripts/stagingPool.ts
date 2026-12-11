export type StagingSlotStatus = 'free' | 'in_use';

export type StagingSlot = {
  slot: number;
  app: string;
  status: StagingSlotStatus;
  branch: string | null;
  pr: number | null;
  claimed_at: string | null;
};

export type StagingPool = {slots: StagingSlot[]};

export type StagingPoolFs = {
  readFileSync: (path: string, encoding: 'utf8') => string;
  writeFileSync: (path: string, data: string) => void;
  renameSync: (from: string, to: string) => void;
  existsSync: (path: string) => boolean;
};

export type ClaimOptions = {
  branch: string;
  pr: number | null;
  claimedAt: string;
  slot?: number;
};

export type ReleaseOptions = {slot?: number; app?: string};

export const createDefaultPool = (): StagingPool => ({
  slots: [1, 2, 3].map(slot => ({
    slot,
    app: `eciperay-stage-${slot}`,
    status: 'free' as const,
    branch: null,
    pr: null,
    claimed_at: null,
  })),
});

const claimTarget = (
  pool: StagingPool,
  slot: number | undefined,
): StagingSlot => {
  const target =
    slot === undefined
      ? pool.slots.find(entry => entry.status === 'free')
      : pool.slots.find(entry => entry.slot === slot);
  if (target === undefined) {
    throw new Error(
      slot === undefined
        ? 'No free staging slot is available.'
        : `Unknown staging slot: ${slot}.`,
    );
  }
  if (target.status !== 'free') {
    throw new Error(
      `Staging slot ${target.slot} (${target.app}) is already in use by branch ${target.branch}.`,
    );
  }
  return target;
};

export const claimStagingSlot = (
  pool: StagingPool,
  options: ClaimOptions,
): StagingPool => {
  if (options.branch.trim() === '') {
    throw new Error('Claiming a staging slot requires a branch.');
  }
  const target = claimTarget(pool, options.slot);
  return {
    slots: pool.slots.map(entry =>
      entry.slot === target.slot
        ? {
            ...entry,
            status: 'in_use' as const,
            branch: options.branch,
            pr: options.pr,
            claimed_at: options.claimedAt,
          }
        : entry,
    ),
  };
};

const releaseTarget = (
  pool: StagingPool,
  options: ReleaseOptions,
): StagingSlot => {
  if (options.slot === undefined && options.app === undefined) {
    throw new Error('Releasing a staging slot requires a slot or an app.');
  }
  const target = pool.slots.find(entry =>
    options.slot === undefined
      ? entry.app === options.app
      : entry.slot === options.slot,
  );
  if (target === undefined) {
    throw new Error(
      options.slot === undefined
        ? `Unknown staging app: ${options.app}.`
        : `Unknown staging slot: ${options.slot}.`,
    );
  }
  if (target.status !== 'in_use') {
    throw new Error(
      `Staging slot ${target.slot} (${target.app}) is not in use.`,
    );
  }
  return target;
};

export const releaseStagingSlot = (
  pool: StagingPool,
  options: ReleaseOptions,
): StagingPool => {
  const target = releaseTarget(pool, options);
  return {
    slots: pool.slots.map(entry =>
      entry.slot === target.slot
        ? {
            ...entry,
            status: 'free' as const,
            branch: null,
            pr: null,
            claimed_at: null,
          }
        : entry,
    ),
  };
};

export const formatStagingPool = (pool: StagingPool): string =>
  pool.slots
    .map(entry => {
      if (entry.status === 'free') {
        return `slot ${entry.slot} ${entry.app} free`;
      }
      const pr = entry.pr === null ? 'no PR' : `PR #${entry.pr}`;
      return `slot ${entry.slot} ${entry.app} in_use branch=${entry.branch} ${pr} claimed_at=${entry.claimed_at}`;
    })
    .join('\n');
