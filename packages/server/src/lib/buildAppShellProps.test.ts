import {buildAppShellProps} from './buildAppShellProps.js';

describe('buildAppShellProps', () => {
  test('signed-out: public nav only, Sign in action, shared footer', () => {
    const props = buildAppShellProps(
      {signedIn: false, isAdmin: false},
      'recipes',
    );

    expect(props.brand).toEqual({label: 'Eciperay', href: '/'});
    expect(props.navItems.map(item => item.id)).toEqual(['home', 'recipes']);
    expect(props.actions).toEqual([
      {id: 'sign-in', label: 'Sign in', href: '/login'},
    ]);
    expect(props.activeItemId).toBe('recipes');
    expect(props.footer?.brand).toEqual({label: 'Eciperay', href: '/'});
    expect(props.search?.label).toBe('Search recipes');
    // The header search callbacks are inert in server HTML.
    expect(() => {
      props.search?.onValueChange('soup');
      props.search?.onSubmit();
    }).not.toThrow();
  });

  test('signed-in non-admin: full nav without Tags, no header actions', () => {
    const props = buildAppShellProps(
      {signedIn: true, isAdmin: false},
      'recipes',
    );

    expect(props.navItems.map(item => item.id)).toEqual([
      'home',
      'recipes',
      'meals',
      'add',
      'profile',
    ]);
    expect(props.actions).toBeUndefined();
  });

  test('signed-in: profile item carries the display name as avatarName (#941)', () => {
    const props = buildAppShellProps(
      {
        signedIn: true,
        isAdmin: false,
        displayName: 'Stephen Sorensen',
        email: 'stephen@example.com',
      },
      'recipes',
    );

    expect(props.navItems.find(item => item.id === 'profile')).toEqual(
      expect.objectContaining({avatarName: 'Stephen Sorensen'}),
    );
  });

  test('signed-in without a display name: avatarName is derived from the email (#941)', () => {
    const props = buildAppShellProps(
      {
        signedIn: true,
        isAdmin: false,
        displayName: null,
        email: 'stephen.sorensen@example.com',
      },
      'recipes',
    );

    expect(props.navItems.find(item => item.id === 'profile')).toEqual(
      expect.objectContaining({avatarName: 'Stephen Sorensen'}),
    );
  });

  test('signed-in admin: Tags item included', () => {
    const props = buildAppShellProps({signedIn: true, isAdmin: true}, null);

    expect(props.navItems.map(item => item.id)).toContain('tags');
  });
});
