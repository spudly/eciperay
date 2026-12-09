import {isInternalTestOwner} from './internalTestAccount.js';

describe('internalTestAccount (#969)', () => {
  test('isInternalTestOwner reads only an explicit true flag', () => {
    expect(isInternalTestOwner({owner_is_internal_test: true})).toBe(true);
    expect(isInternalTestOwner({owner_is_internal_test: false})).toBe(false);
    expect(isInternalTestOwner({owner_is_internal_test: null})).toBe(false);
    expect(isInternalTestOwner({})).toBe(false);
    expect(isInternalTestOwner(undefined)).toBe(false);
    expect(isInternalTestOwner(null)).toBe(false);
  });
});
