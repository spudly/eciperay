import {prereleaseIdentifiers} from './lockfileSyncVersion.ts';

// Semver range-spec parsing for the lockfile sync check (split from
// lockfileSync.ts under #732 T12; no behavior changes).

export type PrimitiveComparator = {
  op: '<' | '<=' | '>' | '>=' | '=';
  core: [number, number, number];
  pre: string[] | null;
};

type SpecBody = {
  // Core segments, padded to three; null marks a wildcard or a segment
  // the spec did not specify ('1.2' and '1.2.x' both give [1, 2, null]).
  segments: (number | null)[];
  // How many leading segments are concrete numbers.
  specified: number;
  // Whether the raw body literally ended in a wildcard segment
  // ('1.2.x'), as opposed to a merely missing one ('1.2').
  trailingWildcard: boolean;
  pre: string[] | null;
};

// Parses a comparator body ('1.2.x', '0.300.0-rc.1') into segments and
// prerelease; null when a segment is neither numeric nor a wildcard, or
// a concrete segment follows a wildcard — forms this check does not
// judge.
export const parseSpecBody = (body: string): SpecBody | null => {
  /* c8 ignore next -- split always returns at least one segment */
  const withoutBuild = body.replace(/^[v=]+/, '').split('+')[0] ?? '';
  const dash = withoutBuild.indexOf('-');
  const coreText = dash === -1 ? withoutBuild : withoutBuild.slice(0, dash);
  const rawSegments = coreText.split('.');
  if (rawSegments.length > 3) {
    return null;
  }
  const segments: (number | null)[] = [];
  let specified = 0;
  let sawWildcard = false;
  for (const segment of rawSegments) {
    if (segment === 'x' || segment === 'X' || segment === '*') {
      sawWildcard = true;
      segments.push(null);
    } else if (/^\d+$/.test(segment)) {
      if (sawWildcard) {
        return null;
      }
      specified += 1;
      segments.push(Number(segment));
    } else {
      return null;
    }
  }
  const trailingWildcard =
    rawSegments.length === 3 &&
    (rawSegments[2] === 'x' ||
      rawSegments[2] === 'X' ||
      rawSegments[2] === '*');
  while (segments.length < 3) {
    segments.push(null);
  }
  return {
    segments,
    specified,
    trailingWildcard,
    pre: prereleaseIdentifiers(body),
  };
};

export const fillZero = (segments: (number | null)[]): [number, number, number] => [
  segments[0] ?? 0,
  segments[1] ?? 0,
  segments[2] ?? 0,
];

// The core one step past the segment at `index` ('1.2' bumped at the
// minor gives 1.3.0) — the exclusive upper bound of a partial range.
export const bumped = (
  segments: (number | null)[],
  index: number,
): [number, number, number] => {
  const core = fillZero(segments);
  /* c8 ignore next -- fillZero always returns numeric segments, so the indexed segment is never nullish */
  core[index] = (core[index] ?? 0) + 1;
  for (let i = index + 1; i < 3; i += 1) {
    core[i] = 0;
  }
  return core;
};
