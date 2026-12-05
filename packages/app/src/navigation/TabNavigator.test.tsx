import {tabNavigatorScreenOptions} from './TabNavigator';

// Regression test for #887: with no tabBarIcon, react-navigation
// renders its MissingIcon placeholder (U+23F7) for every tab, which
// Android's font cannot draw — the tabs showed placeholder boxes
// instead of the intended label-only treatment from #668.
describe('tabNavigatorScreenOptions', () => {
  it('renders no icon for a tab, focused or not', () => {
    expect(
      tabNavigatorScreenOptions.tabBarIcon({
        focused: true,
        color: '#000000',
        size: 24,
      }),
    ).toBeNull();
    expect(
      tabNavigatorScreenOptions.tabBarIcon({
        focused: false,
        color: '#000000',
        size: 24,
      }),
    ).toBeNull();
  });
});
