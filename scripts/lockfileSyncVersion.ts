// Semver version parsing and comparison for the lockfile sync check
// (split from lockfileSync.ts under #732 T12; no behavior changes).

// Parses a version or partial version into [major, minor, patch]; a
// wildcard or missing segment is null. Returns null when a segment is
// neither numeric nor a wildcard. Only the core is returned here;
// prerelease identifiers are parsed separately (prereleaseIdentifiers)
// and build metadata is ignored, as semver precedence ignores it.
export const parseVersionParts = (
  version: string,
): (number | null)[] | null => {
  /* c8 ignore next -- split always returns at least one segment */
  const core = version.replace(/^[v=]+/, '').split(/[-+]/)[0] ?? '';
  const segments = core.split('.');
  const parts: (number | null)[] = [];
  for (const segment of segments) {
    if (segment === 'x' || segment === 'X' || segment === '*') {
      parts.push(null);
    } else if (/^\d+$/.test(segment)) {
      parts.push(Number(segment));
    } else {
      return null;
    }
  }
  while (parts.length < 3) {
    parts.push(null);
  }
  return parts.slice(0, 3);
};

const compareParts = (a: (number | null)[], b: (number | null)[]): number => {
  for (let i = 0; i < 3; i += 1) {
    /* c8 ignore next -- compareFull only passes fully padded numeric tuples, so segments are never nullish */
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return 0;
};

// The dot-separated prerelease identifiers of a version or spec body
// ('1.2.3-beta.1+build' -> ['beta', '1']), or null when there is no
// prerelease. Build metadata (after '+') never affects precedence.
export const prereleaseIdentifiers = (version: string): string[] | null => {
  /* c8 ignore next -- split always returns at least one segment */
  const withoutBuild = version.replace(/^[v=]+/, '').split('+')[0] ?? '';
  const dash = withoutBuild.indexOf('-');
  if (dash === -1) {
    return null;
  }
  return withoutBuild.slice(dash + 1).split('.');
};

// Semver prerelease precedence: a release outranks its prereleases;
// numeric identifiers compare numerically and rank below alphanumeric
// ones; a shorter identifier list ranks below a longer one it prefixes.
const comparePrereleases = (a: string[] | null, b: string[] | null): number => {
  if (a === null && b === null) {
    return 0;
  }
  if (a === null) {
    return 1;
  }
  if (b === null) {
    return -1;
  }
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const left = a[i];
    const right = b[i];
    if (left === undefined) {
      return -1;
    }
    if (right === undefined) {
      return 1;
    }
    const leftNumeric = /^\d+$/.test(left);
    const rightNumeric = /^\d+$/.test(right);
    if (leftNumeric && rightNumeric) {
      const diff = Number(left) - Number(right);
      if (diff !== 0) {
        return diff;
      }
    } else if (leftNumeric) {
      return -1;
    } else if (rightNumeric) {
      return 1;
    } else if (left !== right) {
      return left < right ? -1 : 1;
    }
  }
  return 0;
};

// Full semver comparison (core, then prerelease precedence) of two
// version bodies whose cores both parsed.
export const compareFull = (
  versionParts: (number | null)[],
  versionPre: string[] | null,
  specParts: (number | null)[],
  specPre: string[] | null,
): number => {
  const core = compareParts(versionParts, specParts);
  return core === 0 ? comparePrereleases(versionPre, specPre) : core;
};
