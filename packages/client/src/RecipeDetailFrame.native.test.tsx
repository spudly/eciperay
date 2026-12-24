import {Text as RNText} from 'react-native';

import {renderWithProviders} from './test/pageTestUtils.js';

// RecipeDetailFrame native branch (#1016 coverage restructure,
// Stephen 2026-12-24): the frame's platform split keys off
// tamagui's isWeb — this suite pins it to false so the native
// (grow + shrink) frame renders, while the web suite covers the
// isWeb branch through the page's loading/owner states. This
// package's ESM jest setup does not hoist jest.mock (the
// SkeletonBone theme mock never took effect for the same
// reason), so the mock registers through unstable_mockModule
// and the page module loads dynamically after it, per the
// platformAccessibility native suite's pattern.
jest.unstable_mockModule('tamagui', () => {
  const actual = jest.requireActual<typeof import('tamagui')>('tamagui');
  return {
    ...actual,
    isWeb: false,
  };
});

describe('RecipeDetailFrame (native)', () => {
  test('renders its children in the native frame', async () => {
    const {RecipeDetailFrame} = await import('./RecipeDetailPage.js');
    const view = await renderWithProviders(
      <RecipeDetailFrame>
        <RNText>Native frame content</RNText>
      </RecipeDetailFrame>,
    );
    expect(view.container.firstChild).not.toBeNull();
    expect(view.getByText('Native frame content')).toBeInTheDocument();
    view.unmount();
  });
});
