import {createTamaguiConfig} from '@spudly/ui/tamagui.config';
import {eciperayTheme} from '@spudly/ui/themes/eciperay';

/**
 * The hosts' Tamagui config, created via the DS factory, NOT imported
 * prebuilt from @spudly/ui (single implementation, #673). Tamagui v3
 * resolves against the most recent global `createTamagui()` config, and
 * @spudly/ui creates several at module scope, so importing the prebuilt
 * config left another brand's config in charge (#149). This module
 * evaluates after @spudly/ui, so its config is the last and effective
 * one: exactly one config creation per app entry.
 */
export const eciperayTamaguiConfig = createTamaguiConfig(eciperayTheme);
