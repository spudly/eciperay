import {jest} from '@jest/globals';

import {platformAccessibilityProps} from './platformAccessibility.js';

// platformAccessibilityProps (#1016): on web it translates RN accessibility
// props to ARIA, with caller-supplied ARIA props winning over the translated
// RN props. The jest environment is web (jsdom), so these cases exercise the
// web translation branches.
describe('platformAccessibilityProps (web translation)', () => {
  test('translates label and labelledby from RN props', () => {
    expect(
      platformAccessibilityProps({
        accessibilityLabel: 'Close',
        accessibilityLabelledBy: 'title-id',
      }),
    ).toEqual({'aria-label': 'Close', 'aria-labelledby': 'title-id'});
  });

  test('joins an array labelledby and lets ARIA props win', () => {
    expect(
      platformAccessibilityProps({
        accessibilityLabel: 'RN label',
        'aria-label': 'ARIA label',
        accessibilityLabelledBy: ['a', 'b'],
      }),
    ).toEqual({'aria-label': 'ARIA label', 'aria-labelledby': 'a b'});
    expect(
      platformAccessibilityProps({
        accessibilityLabelledBy: 'rn-id',
        'aria-labelledby': 'aria-id',
      }),
    ).toEqual({'aria-labelledby': 'aria-id'});
  });

  test('returns an empty set for empty input', () => {
    expect(platformAccessibilityProps({})).toEqual({});
  });

  test('maps RN roles whose ARIA spelling differs', () => {
    expect(platformAccessibilityProps({accessibilityRole: 'adjustable'})).toEqual({role: 'slider'});
    expect(platformAccessibilityProps({accessibilityRole: 'header'})).toEqual({role: 'heading'});
    expect(platformAccessibilityProps({accessibilityRole: 'image'})).toEqual({role: 'img'});
    expect(platformAccessibilityProps({accessibilityRole: 'imagebutton'})).toEqual({role: 'button'});
  });

  test('passes through same-spelling roles and lets an explicit role win', () => {
    expect(platformAccessibilityProps({accessibilityRole: 'button'})).toEqual({role: 'button'});
    expect(
      platformAccessibilityProps({accessibilityRole: 'header', role: 'banner'}),
    ).toEqual({role: 'banner'});
  });

  test('translates every accessibilityState field', () => {
    expect(
      platformAccessibilityProps({
        accessibilityState: {
          disabled: true,
          selected: false,
          checked: 'mixed',
          busy: true,
          expanded: false,
        },
      }),
    ).toEqual({
      'aria-disabled': true,
      'aria-selected': false,
      'aria-checked': 'mixed',
      'aria-busy': true,
      'aria-expanded': false,
    });
  });

  test('lets ARIA state props win over accessibilityState', () => {
    expect(
      platformAccessibilityProps({
        accessibilityState: {disabled: false, selected: true, checked: false, busy: false, expanded: true},
        'aria-disabled': true,
        'aria-selected': false,
        'aria-checked': true,
        'aria-busy': true,
        'aria-expanded': false,
      }),
    ).toEqual({
      'aria-disabled': true,
      'aria-selected': false,
      'aria-checked': true,
      'aria-busy': true,
      'aria-expanded': false,
    });
  });

  test('translates live region, hidden, and level', () => {
    expect(platformAccessibilityProps({accessibilityLiveRegion: 'none'})).toEqual({'aria-live': 'off'});
    expect(platformAccessibilityProps({accessibilityLiveRegion: 'polite'})).toEqual({'aria-live': 'polite'});
    expect(
      platformAccessibilityProps({accessibilityLiveRegion: 'assertive', 'aria-live': 'off'}),
    ).toEqual({'aria-live': 'off'});
    expect(platformAccessibilityProps({accessibilityElementsHidden: true})).toEqual({'aria-hidden': true});
    expect(
      platformAccessibilityProps({accessibilityElementsHidden: true, 'aria-hidden': false}),
    ).toEqual({'aria-hidden': false});
    expect(platformAccessibilityProps({'aria-level': 2})).toEqual({'aria-level': 2});
  });

  test('translates accessibilityValue fields and lets ARIA values win', () => {
    expect(
      platformAccessibilityProps({
        accessibilityValue: {min: 0, max: 10, now: 4, text: '4 of 10'},
      }),
    ).toEqual({
      'aria-valuemin': 0,
      'aria-valuemax': 10,
      'aria-valuenow': 4,
      'aria-valuetext': '4 of 10',
    });
    expect(
      platformAccessibilityProps({
        accessibilityValue: {min: 0, max: 10, now: 4, text: '4 of 10'},
        'aria-valuemin': 1,
        'aria-valuemax': 9,
        'aria-valuenow': 3,
        'aria-valuetext': '3 of 9',
      }),
    ).toEqual({
      'aria-valuemin': 1,
      'aria-valuemax': 9,
      'aria-valuenow': 3,
      'aria-valuetext': '3 of 9',
    });
    expect(platformAccessibilityProps({accessibilityValue: {}})).toEqual({});
  });
});

describe('platformAccessibilityProps (native passthrough)', () => {
  test('passes defined props through, filtering undefined and dropping aria-level', async () => {
    let nativeProps: typeof platformAccessibilityProps | undefined;
    await jest.isolateModulesAsync(async () => {
      jest.unstable_mockModule('tamagui', () => ({isWeb: false}));
      const fresh = await import('./platformAccessibility.js');
      nativeProps = fresh.platformAccessibilityProps;
    });
    if (!nativeProps) {
      throw new Error('isolated native module did not load');
    }
    const fn = nativeProps;
    expect(
      fn({
        accessibilityLabel: 'Close',
        accessibilityRole: 'button',
        accessibilityState: {disabled: true},
        'aria-label': 'Close',
      }),
    ).toEqual({
      accessibilityLabel: 'Close',
      accessibilityRole: 'button',
      accessibilityState: {disabled: true},
      'aria-label': 'Close',
    });
    expect(
      fn({accessibilityLabel: undefined, accessibilityHint: 'Hint', 'aria-level': 2}),
    ).toEqual({accessibilityHint: 'Hint'});
    expect(fn({})).toEqual({});
  });
});
