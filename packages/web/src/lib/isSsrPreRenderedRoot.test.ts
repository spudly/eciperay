import {
  isSsrPreRenderedRoot,
  SSR_ROOT_ATTRIBUTE,
} from './isSsrPreRenderedRoot.js';

const makeRoot = (attribute: string | null, withChildren: boolean) => {
  const root = document.createElement('div');
  if (attribute !== null) {
    root.setAttribute(SSR_ROOT_ATTRIBUTE, attribute);
  }
  if (withChildren) {
    root.appendChild(document.createElement('p'));
  }
  return root;
};

describe('isSsrPreRenderedRoot', () => {
  test('is true for a marked root with server-rendered content', () => {
    expect(isSsrPreRenderedRoot(makeRoot('true', true))).toBe(true);
  });

  test('is false for a marked root with no content', () => {
    expect(isSsrPreRenderedRoot(makeRoot('true', false))).toBe(false);
  });

  test('is false for an unmarked root with content (bespoke SSR fragments)', () => {
    expect(isSsrPreRenderedRoot(makeRoot(null, true))).toBe(false);
  });

  test('is false when the marker is not "true"', () => {
    expect(isSsrPreRenderedRoot(makeRoot('false', true))).toBe(false);
  });
});
