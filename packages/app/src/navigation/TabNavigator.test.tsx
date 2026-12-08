import {NavIconView} from '@spudly/ui';

import {tabBarIconForKind} from './TabNavigator';

// Regression tests for #887 / #891: the tab bar renders the same
// icons as web. The host passes only each tab's semantic kind
// and @spudly/ui's NavIconView chooses the glyph (design-system
// #1093) — a missing renderer is what made react-navigation fall
// back to its MissingIcon placeholder (U+23F7), which Android's
// font cannot draw (the placeholder boxes in #887), and the
// label-only renderer that first shipped for #887 was rejected
// on #891 in favor of real icons.
describe('tabBarIconForKind', () => {
  it.each(['home', 'recipes', 'meals', 'add', 'feedback', 'profile'] as const)(
    'renders the DS icon for the %s tab at the chrome-supplied size and tint',
    kind => {
      const icon = tabBarIconForKind(kind)({color: '#123456', size: 20});
      expect(icon.type).toBe(NavIconView);
      expect(icon.props).toEqual({kind, color: '#123456', size: 20});
    },
  );
});
