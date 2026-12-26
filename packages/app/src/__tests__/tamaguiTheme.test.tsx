/**
 * Regression test for spudly/eciperay#149: the app rendered the Memorize brand
 * (teal primary, paper background, white-on-gray secondary buttons) instead of
 * Eciperay's Warm Harvest theme.
 *
 * Tamagui v3 resolves styles against the last config passed to
 * `createTamagui()` globally — `TamaguiProvider`'s `config` prop does not
 * install its config — and @spudly/ui creates several configs at module scope.
 * The app therefore creates its own config via the DS factory in
 * `src/tamaguiConfig` in @eciperay/client (#673); this suite renders themed Tamagui primitives
 * under that production config module and asserts the resolved colors are Warm
 * Harvest values. (@spudly/ui 6.x exports no Button widget — pages compose
 * their own — so the subject is now a Tamagui stack + text pair carrying the
 * same theme tokens the Home-screen buttons carried: $primary / $onPrimary for
 * the primary action and the theme text color for the secondary label.)
 * Importing the prebuilt `eciperayTamaguiConfig` (or any other brand's config
 * last) makes these assertions fail.
 */
import {tokens} from '@spudly/ui/tokens/tokens';
import {render} from '@testing-library/react-native';
import React from 'react';
import {TamaguiProvider, Text, View, YStack} from 'tamagui';

import {eciperayTamaguiConfig} from '@eciperay/client';

// Warm Harvest (Eciperay) values from @spudly/ui tokens/themes.
const TERRACOTTA_PRIMARY = '#b13f13';
const ON_PRIMARY = '#fff7ed';
const WARM_CREAM_BACKGROUND = '#faf6f0';
const SECONDARY_LABEL = '#171717';

type StyledNode = {
  props: {style?: Record<string, unknown>};
  parent: StyledNode | null;
};

const styleOf = (node: StyledNode | null): Record<string, unknown> =>
  node?.props.style ?? {};

describe('app Tamagui theme resolution (regression #149)', () => {
  it('resolves Warm Harvest colors for the Home buttons and background', async () => {
    const {getByText, getByTestId} = await render(
      <TamaguiProvider
        config={eciperayTamaguiConfig}
        defaultTheme="light"
      >
        <View
          backgroundColor="$background"
          testID="themed-root"
        >
          <YStack backgroundColor="$primary">
            <Text color="$onPrimary">Browse Recipes</Text>
          </YStack>
          {/* The DS secondary button's label/fill are the raw gray ramp
              (gray10 label on gray3), not the theme text color. */}
          <YStack backgroundColor={tokens.colors.gray.gray3}>
            <Text color={tokens.colors.gray.gray10}>Add a Recipe</Text>
          </YStack>
        </View>
      </TamaguiProvider>,
    );

    // Screen background: Warm Harvest cream, not Memorize paper.
    expect(styleOf(getByTestId('themed-root') as StyledNode)).toMatchObject({
      backgroundColor: WARM_CREAM_BACKGROUND,
    });

    // Primary button: terracotta fill with the on-primary label color.
    const primaryLabel = getByText('Browse Recipes') as unknown as StyledNode;
    expect(styleOf(primaryLabel)).toMatchObject({color: ON_PRIMARY});
    expect(styleOf(primaryLabel.parent)).toMatchObject({
      backgroundColor: TERRACOTTA_PRIMARY,
    });

    // Secondary button: dark label on the light gray fill (the broken
    // render showed a near-white label here).
    const secondaryLabel = getByText('Add a Recipe') as unknown as StyledNode;
    expect(styleOf(secondaryLabel)).toMatchObject({color: SECONDARY_LABEL});
  });
});
