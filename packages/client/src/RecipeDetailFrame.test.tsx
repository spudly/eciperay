import {jest} from '@jest/globals';

import {renderWithProviders} from './test/pageTestUtils.js';

// RecipeDetailFrame native branch (#1016): the frame's
// platform split keys off tamagui's isWeb — this suite pins
// it to false so the native (grow + shrink) frame renders;
// the web branch is covered through RecipeDetailPage's own
// suites. ESM jest here does not hoist jest.mock, so the
// mock registers through unstable_mockModule and the frame
// module loads dynamically after it.
jest.unstable_mockModule('tamagui', () => {
  const actual = jest.requireActual<typeof import('tamagui')>('tamagui');
  return {...actual, isWeb: false};
});

describe('RecipeDetailFrame (native)', () => {
  test('renders its children in the native frame', async () => {
    const {RecipeDetailFrame} = await import('./RecipeDetailFrame.js');
    const {Text} = await import('@spudly/ui/widgets/data/Text');
    const Frame = RecipeDetailFrame;
    const view = await renderWithProviders(
      <Frame>
        <Text>Native frame content</Text>
      </Frame>,
    );
    expect(view.getByText('Native frame content')).toBeInTheDocument();
    view.unmount();
  });
});
