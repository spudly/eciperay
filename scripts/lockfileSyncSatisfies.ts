import type {PrimitiveComparator} from './lockfileSyncSpec.ts';
import {
  desugarHyphen,
  desugarToken,
} from './lockfileSyncDesugar.ts';
import {
  compareFull,
  parseVersionParts,
  prereleaseIdentifiers,
} from './lockfileSyncVersion.ts';

// Semver range satisfaction for the lockfile sync check (split from
// lockfileSync.ts under #732 T12; no behavior changes).

const matchesComparator = (
  versionParts: [number, number, number],
  versionPre: string[] | null,
  comparator: PrimitiveComparator,
): boolean => {
  const cmp = compareFull(
    versionParts,
    versionPre,
    comparator.core,
    comparator.pre,
  );
  switch (comparator.op) {
    case '<': {
      return cmp < 0;
    }
    case '<=': {
      return cmp <= 0;
    }
    case '>': {
      return cmp > 0;
    }
    case '>=': {
      return cmp >= 0;
    }
    case '=': {
      return cmp === 0;
    }
  }
};

// One OR alternative: a space-separated AND set of comparators (with at
// most one hyphen range). 'not-judged' propagates: a set containing a
// form this check cannot parse is not this check's to judge.
const satisfiesAlternative = (
  versionParts: [number, number, number],
  versionPre: string[] | null,
  alternative: string,
): boolean | 'not-judged' => {
  // npm trims whitespace between an operator and its version
  // ('>= 1.2.3', '^ 1.2') before tokenizing; join them first, or the
  // bare operator token is unparseable and the whole set would be
  // silently treated as not judged.
  const joined = alternative.replaceAll(
    /(>=|<=|~>|~=|>|<|=|\^|~)\s+(?=[\dvxX*])/g,
    '$1',
  );
  const tokens = joined.trim().split(/\s+/).filter(Boolean);
  const comparators: PrimitiveComparator[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    /* c8 ignore next -- the loop index is bounded by tokens.length, so the token is never nullish */
    const token = tokens[i] ?? '';
    if (token === '-' && i > 0 && i < tokens.length - 1) {
      continue;
    }
    const previous = tokens[i - 1];
    const next = tokens[i + 1];
    const desugared =
      next === '-'
        ? desugarHyphen(token, tokens[i + 2] ?? '')
        : previous === '-'
          ? []
          : desugarToken(token);
    if (desugared === 'not-judged') {
      return 'not-judged';
    }
    if (desugared === 'invalid') {
      return false;
    }
    comparators.push(...desugared);
  }
  if (!comparators.every(c => matchesComparator(versionParts, versionPre, c))) {
    return false;
  }
  // npm's prerelease gate: a prerelease version satisfies a set only
  // when some comparator in it carries a prerelease with the same core
  // version — '^1.2.0' does not admit '1.2.3-beta.1', while
  // '^1.2.3-beta.1' admits '1.2.3-beta.2' but not '1.2.4-beta.1'.
  if (versionPre === null) {
    return true;
  }
  return comparators.some(
    c =>
      c.pre !== null &&
      c.core[0] === versionParts[0] &&
      c.core[1] === versionParts[1] &&
      c.core[2] === versionParts[2],
  );
};

// npm-compatible satisfaction for registry specs: '*', exact, caret,
// tilde, comparators, partial and wildcard forms ('1.2', '1.2.x'),
// hyphen ranges, space-separated AND sets, and '||' OR sets. Forms
// this check cannot parse (dist-tags like 'beta', non-version text)
// are not judged and report satisfied — the caller filters
// non-registry specs, and a lockfile desync must never hide behind a
// parser gap for the forms above, which are judged exactly.
export const versionSatisfiesSpec = (
  version: string,
  spec: string,
): boolean => {
  const trimmed = spec.trim();
  if (trimmed === 'latest') {
    return true;
  }
  const rawParts = parseVersionParts(version);
  if (rawParts === null) {
    return true;
  }
  const versionParts: [number, number, number] = [
    rawParts[0] ?? 0,
    rawParts[1] ?? 0,
    rawParts[2] ?? 0,
  ];
  const versionPre = prereleaseIdentifiers(version);
  if (trimmed === '' || trimmed === '*' || trimmed === 'x' || trimmed === 'X') {
    // The any-range admits releases only; npm never resolves it to a
    // prerelease.
    return versionPre === null;
  }
  let sawNotJudged = false;
  for (const alternative of trimmed.split('||')) {
    const result = satisfiesAlternative(versionParts, versionPre, alternative);
    if (result === true) {
      return true;
    }
    if (result === 'not-judged') {
      sawNotJudged = true;
    }
  }
  return sawNotJudged;
};
