import {profileAvatarName} from './profileAvatarName.js';

describe('profileAvatarName', () => {
  test('uses the display name when one is set, trimmed', () => {
    expect(
      profileAvatarName({
        displayName: '  Stephen  ',
        email: 'stephen@example.com',
      }),
    ).toBe('Stephen');
  });

  test('reduces a multi-word display name to its initials (PR #946 review)', () => {
    expect(
      profileAvatarName({
        displayName: '  Stephen Sorensen  ',
        email: 'stephen@example.com',
      }),
    ).toBe('SS');
    expect(profileAvatarName({displayName: 'Jane Mary Doe Smith'})).toBe(
      'JMD',
    );
  });

  test('derives a name from a dotted email local part when no display name is set', () => {
    expect(
      profileAvatarName({
        displayName: null,
        email: 'stephen.sorensen@example.com',
      }),
    ).toBe('SS');
    expect(
      profileAvatarName({displayName: '   ', email: 'jane_doe-x@example.com'}),
    ).toBe('JDX');
  });

  test('derives a single-word name from a plain email local part', () => {
    expect(profileAvatarName({email: 'cook@example.com'})).toBe('Cook');
    expect(profileAvatarName({email: 'cook'})).toBe('Cook');
  });

  test('ignores empty words from leading or repeated separators', () => {
    expect(profileAvatarName({email: '.stephen..sorensen.@example.com'})).toBe(
      'SS',
    );
  });

  test('returns undefined when neither source yields a name', () => {
    expect(profileAvatarName(null)).toBeUndefined();
    const noUser: {user?: Parameters<typeof profileAvatarName>[0]} = {};
    expect(profileAvatarName(noUser.user)).toBeUndefined();
    expect(profileAvatarName({})).toBeUndefined();
    expect(profileAvatarName({displayName: null, email: null})).toBeUndefined();
    expect(profileAvatarName({email: '   '})).toBeUndefined();
    expect(profileAvatarName({email: '@example.com'})).toBeUndefined();
    expect(profileAvatarName({email: '...@example.com'})).toBeUndefined();
  });
});
