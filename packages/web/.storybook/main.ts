import {join} from 'node:path';

import type {StorybookConfig} from '@storybook/react-vite';

// Web Storybook for the Eciperay host (#991, DS #1137 §2): migrated
// pages' stories live beside their page files and run here, the same
// way the design system's root Storybook runs its pages' stories.
// Since #1033 the migrated pages live in @eciperay/client, so this
// Storybook also globs packages/client/src stories. The native
// counterpart is packages/app's .rnstorybook (same CSF files
// pattern, on-device).
//
// Absolute path (Storybook runs from packages/web): the alias below
// replaces the whole import specifier, so a relative replacement
// would be resolved against the importing file inside
// react-native-svg and miss.
const svgSoundModuleStub = join(process.cwd(), 'svgSoundModuleStub.ts');

// Tamagui reads a number of process.env.* flags that don't exist in
// the browser; without defines for them the pre-bundled tamagui.js
// throws "ReferenceError: process is not defined" (mirrors the design
// system's .storybook/main.ts). All of Tamagui's uses are string
// comparisons or truthiness checks, so empty string safely selects
// the default web behavior.
const tamaguiEnvVars = [
  'DEBUG',
  'IS_STATIC',
  'TAMAGUI_BAIL_AFTER_SCANNING_X_CSS_RULES',
  'TAMAGUI_CSS_LAYER',
  'TAMAGUI_CSS_VARIABLE_PREFIX',
  'TAMAGUI_DID_OUTPUT_CSS',
  'TAMAGUI_DISABLE_NO_THEME_WARNING',
  'TAMAGUI_DISABLE_SLIDER_INTERVAL',
  'TAMAGUI_DOES_SSR_CSS',
  'TAMAGUI_DYNAMIC_COLOR_IOS',
  'TAMAGUI_ENABLE_STYLE_TOKEN_PROVENANCE',
  'TAMAGUI_ENVIRONMENT',
  'TAMAGUI_HEADLESS',
  'TAMAGUI_INSERT_SELECTOR_TRIES',
  'TAMAGUI_LAYOUT_FRAME_SKIP',
  'TAMAGUI_MEMOIZE_STYLED_HOC',
  'TAMAGUI_ONLAYOUT_PRETRANSFORM',
  'TAMAGUI_RNGH_PRESS_DELAY',
  'TAMAGUI_RUNTIME',
  'TAMAGUI_STACK_Z_INDEX_GLOBAL',
  'TAMAGUI_STYLE_INSERTION_WARNING_LIMIT',
  'TAMAGUI_TOKEN_PREFIX',
  'TAMAGUI_USE_WINDOW_DIMENSIONS_MAX_UPDATE_MS',
  'TEST_NATIVE_PLATFORM',
];

const config: StorybookConfig = {
  stories: [
    '../src/**/*.stories.@(ts|tsx)',
    '../../client/src/**/*.stories.@(ts|tsx)',
  ],
  framework: {name: '@storybook/react-vite', options: {}},
  // eslint-disable-next-line @typescript-eslint/require-await -- viteFinal is async-shaped for Storybook's config type; the body is synchronous.
  viteFinal: async config => {
    const tamaguiDefine = Object.fromEntries(
      tamaguiEnvVars.map(name => [`process.env.${name}`, JSON.stringify('')]),
    );
    return {
      ...config,
      resolve: {
        ...config.resolve,
        // Platform extensions, web first — the same resolution the
        // web app's own vite.config.ts uses: @spudly/ui's graph
        // reaches react-native-svg, whose package ships .web.js
        // variants; resolving those keeps the native fabric codegen
        // specs out of the web bundle.
        extensions: [
          '.web.tsx',
          '.web.ts',
          '.web.js',
          '.tsx',
          '.ts',
          '.jsx',
          '.js',
          '.json',
        ],
        alias: [
          // react-native-svg's sound module is native-only and
          // breaks the web build (TurboModuleRegistry is not
          // exported by react-native-web) — see
          // packages/web/svgSoundModuleStub.ts. This entry must
          // precede the react-native alias below.
          {
            find: /^.*NativeSvgSoundModule(\.js)?$/,
            replacement: svgSoundModuleStub,
          },
          // Design-system page components render React Native
          // primitives such as FlatList; resolve react-native to
          // react-native-web, the same substitution the web build
          // (vite.config.ts) makes. Exact-name alias only.
          {find: /^react-native$/, replacement: 'react-native-web'},
          {
            find: /^react-native-svg$/,
            replacement: 'react-native-svg/lib/module/index.js',
          },
        ],
      },
      define: {...config.define, ...tamaguiDefine},
    };
  },
};

export default config;
