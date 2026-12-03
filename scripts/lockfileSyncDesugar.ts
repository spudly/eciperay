import {
  bumped,
  fillZero,
  parseSpecBody,
  type PrimitiveComparator,
} from './lockfileSyncSpec.ts';

// Semver range desugaring for the lockfile sync check (split from
// lockfileSync.ts under #732 T12; no behavior changes).

// A token desugars to primitive comparators, 'not-judged' (a form this
// check cannot parse — never a failure), or 'invalid' (a form npm
// itself rejects, e.g. a prerelease on a partial version: it matches
// nothing).
export type Desugared = PrimitiveComparator[] | 'not-judged' | 'invalid';

export const desugarToken = (token: string): Desugared => {
  const match = /^([~^><=]*)(.+)$/.exec(token);
  const body = match?.[2];
  /* c8 ignore next 3 -- tokens are always non-empty strings, so the regex always matches with a body */
  if (match === null || body === undefined) {
    return 'not-judged';
  }
  const parsed = parseSpecBody(body);
  if (parsed === null) {
    return 'not-judged';
  }
  /* c8 ignore next -- the regex operator group always participates in a match, even as an empty string */
  const rawOp = match[1] ?? '';
  // node-semver tolerates '~>' and '~=' as tilde aliases; any other
  // multi-character operator run ('^>', '=>', '>>') is an invalid
  // range there — it matches nothing, like a partial prerelease.
  const op = rawOp === '~>' || rawOp === '~=' ? '~' : rawOp;
  if (op.length > 1 && op !== '>=' && op !== '<=') {
    return 'invalid';
  }
  const {segments, specified, pre} = parsed;
  if (pre !== null && specified < 3) {
    // npm rejects prereleases on partial versions ('>=1.2-alpha',
    // '^1.2-beta') — except a trailing-wildcard form like '1.2.x-beta.1',
    // which desugars to the plain x-range with the prerelease dropped.
    const trailingWildcard =
      (op === '' || op === '=') &&
      parsed.trailingWildcard &&
      segments[0] !== null &&
      segments[1] !== null;
    if (!trailingWildcard) {
      return 'invalid';
    }
    return desugarToken(`=${body.slice(0, body.indexOf('-'))}`);
  }
  const filled = fillZero(segments);
  const lower: PrimitiveComparator = {op: '>=', core: filled, pre};
  switch (op) {
    case '':
    case '=': {
      if (specified === 0) {
        return [];
      }
      if (specified < 3) {
        return [
          {op: '>=', core: filled, pre: null},
          {op: '<', core: bumped(segments, specified - 1), pre: ['0']},
        ];
      }
      return [{op: '=', core: filled, pre}];
    }
    case '^': {
      if (specified === 0) {
        return [];
      }
      // Bump the first non-zero segment, or the last specified segment
      // when all are zero ('^0.0' -> <0.1.0-0, '^0' -> <1.0.0-0).
      let bumpIndex = specified - 1;
      for (let i = 0; i < specified; i += 1) {
        /* c8 ignore next -- the first `specified` segments are always numeric: parseSpecBody rejects a numeric segment after a wildcard */
        if ((segments[i] ?? 0) > 0) {
          bumpIndex = i;
          break;
        }
      }
      return [lower, {op: '<', core: bumped(segments, bumpIndex), pre: ['0']}];
    }
    case '~': {
      if (specified === 0) {
        return [];
      }
      const bumpIndex = specified === 1 ? 0 : 1;
      return [lower, {op: '<', core: bumped(segments, bumpIndex), pre: ['0']}];
    }
    case '>': {
      return specified < 3
        ? [{op: '>=', core: bumped(segments, specified - 1), pre: null}]
        : [{op: '>', core: filled, pre}];
    }
    case '>=': {
      return specified < 3
        ? [{op: '>=', core: filled, pre: null}]
        : [{op: '>=', core: filled, pre}];
    }
    case '<': {
      return specified < 3
        ? [{op: '<', core: filled, pre: ['0']}]
        : [{op: '<', core: filled, pre}];
    }
    case '<=': {
      return specified < 3
        ? [{op: '<', core: bumped(segments, specified - 1), pre: ['0']}]
        : [{op: '<=', core: filled, pre}];
    }
    /* c8 ignore next 3 -- the regex only produces the handled operators; multi-character runs other than >= and <= are rejected above */
    default: {
      return 'not-judged';
    }
  }
};

// Hyphen ranges ('1.2.3 - 2.0.0') desugar to a lower '>'=' bound and,
// for a partial upper bound, an exclusive bumped bound ('1.2 - 2' ->
// '>=1.2.0 <3.0.0-0'); a full upper bound stays inclusive.
export const desugarHyphen = (from: string, to: string): Desugared => {
  const fromParsed = parseSpecBody(from);
  const toParsed = parseSpecBody(to);
  if (fromParsed === null || toParsed === null) {
    return 'not-judged';
  }
  if (
    (fromParsed.pre !== null && fromParsed.specified < 3) ||
    (toParsed.pre !== null && toParsed.specified < 3)
  ) {
    return 'invalid';
  }
  const comparators: PrimitiveComparator[] = [
    {op: '>=', core: fillZero(fromParsed.segments), pre: fromParsed.pre},
  ];
  if (toParsed.specified < 3) {
    if (toParsed.specified > 0) {
      comparators.push({
        op: '<',
        core: bumped(toParsed.segments, toParsed.specified - 1),
        pre: ['0'],
      });
    }
  } else {
    comparators.push({
      op: '<=',
      core: fillZero(toParsed.segments),
      pre: toParsed.pre,
    });
  }
  return comparators;
};
