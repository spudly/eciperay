import {fileURLToPath} from 'node:url';

import type {StagingPoolFs} from './stagingPool.ts';
import {
  claimStagingSlot,
  createDefaultPool,
  formatStagingPool,
  releaseStagingSlot,
} from './stagingPool.ts';
import {
  defaultStagingPoolFs,
  loadStagingPool,
  saveStagingPool,
} from './stagingPoolInventory.ts';

export type StagingPoolCliDeps = {
  fs?: StagingPoolFs;
  log?: Pick<Console, 'error' | 'log'>;
  exit?: (code: number) => void;
  now?: () => string;
  inventoryPath?: string;
};

type StagingPoolCliContext = {
  fs: StagingPoolFs;
  log: Pick<Console, 'error' | 'log'>;
  now: () => string;
  inventoryPath: string;
};

const getFlag = (args: string[], name: string): string | undefined => {
  const index = args.indexOf(name);
  if (index === -1 || index + 1 >= args.length) {
    return undefined;
  }
  return args[index + 1];
};

const parseOptionalPositiveInt = (
  value: string | undefined,
  label: string,
): number | undefined => {
  if (value === undefined) {
    return undefined;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} must be a positive integer, got: ${value}.`);
  }
  return parsed;
};

const runClaimCommand = (args: string[], ctx: StagingPoolCliContext): void => {
  const branch = getFlag(args, '--branch');
  if (branch === undefined) {
    throw new Error('Claim requires --branch <branch>.');
  }
  const claimed = claimStagingSlot(loadStagingPool(ctx.inventoryPath, ctx.fs), {
    branch,
    pr: parseOptionalPositiveInt(getFlag(args, '--pr'), '--pr') ?? null,
    claimedAt: ctx.now(),
    slot: parseOptionalPositiveInt(getFlag(args, '--slot'), '--slot'),
  });
  saveStagingPool(ctx.inventoryPath, claimed, ctx.fs);
  ctx.log.log(`Claimed staging slot for branch ${branch}.`);
};

const runReleaseCommand = (
  args: string[],
  ctx: StagingPoolCliContext,
): void => {
  const released = releaseStagingSlot(
    loadStagingPool(ctx.inventoryPath, ctx.fs),
    {
      slot: parseOptionalPositiveInt(getFlag(args, '--slot'), '--slot'),
      app: getFlag(args, '--app'),
    },
  );
  saveStagingPool(ctx.inventoryPath, released, ctx.fs);
  ctx.log.log('Released staging slot.');
};

const dispatchCommand = (args: string[], ctx: StagingPoolCliContext): void => {
  const command = args[0];
  if (command === 'init') {
    if (ctx.fs.existsSync(ctx.inventoryPath)) {
      ctx.log.log(
        `Staging pool inventory already exists at ${ctx.inventoryPath}.`,
      );
      return;
    }
    saveStagingPool(ctx.inventoryPath, createDefaultPool(), ctx.fs);
    ctx.log.log(`Created staging pool inventory at ${ctx.inventoryPath}.`);
    return;
  }
  if (command === 'list') {
    ctx.log.log(formatStagingPool(loadStagingPool(ctx.inventoryPath, ctx.fs)));
    return;
  }
  if (command === 'claim') {
    runClaimCommand(args, ctx);
    return;
  }
  if (command === 'release') {
    runReleaseCommand(args, ctx);
    return;
  }
  throw new Error(
    'Usage: stagingPool <init|list|claim|release> [--inventory <path>] [--branch <branch>] [--pr <number>] [--slot <number>] [--app <app>]',
  );
};

export const runStagingPoolCli = (
  args: string[] = [],
  deps: StagingPoolCliDeps = {},
): void => {
  const log = deps.log ?? console;
  const exit =
    deps.exit ??
    ((code: number) => {
      /* c8 ignore next -- default process exit wrapper; tests inject exit */
      process.exit(code);
    });
  const ctx: StagingPoolCliContext = {
    fs: deps.fs ?? defaultStagingPoolFs,
    log,
    now: deps.now ?? (() => new Date().toISOString()),
    inventoryPath:
      deps.inventoryPath ?? getFlag(args, '--inventory') ?? 'staging-pool.json',
  };
  try {
    dispatchCommand(args, ctx);
  } catch (error) {
    log.error(error instanceof Error ? error.message : String(error));
    exit(1);
  }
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

export const maybeRunStagingPoolCli = (
  directRun: boolean = isDirectRun(),
  run: () => void = () => {
    /* c8 ignore next -- default CLI entrypoint delegates to runStagingPoolCli */
    runStagingPoolCli(process.argv.slice(2));
  },
): void => {
  if (directRun) {
    run();
  }
};

maybeRunStagingPoolCli();
