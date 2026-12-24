import type {KnipConfig} from 'knip';

const config: KnipConfig = {
  workspaces: {
    '.': {
      entry: ['scripts/*.ts', 'eslint-rules/*.ts'],
      project: ['scripts/**/*.ts', 'eslint-rules/**/*.ts'],
      ignoreDependencies: [
        'patch-package', // invoked via postinstall hook
        '@commitlint/types', // type-only import in commitlint.config.cjs
        'vite', // resolved at the root by workspace tooling (vitest/knip load packages/web's vitest.config.ts from the root)
        'react-native-web', // resolved at the root by packages/client's jest moduleNameMapper and the web Storybook vite alias
        'storybook', // resolved at the root by packages/client's @storybook/react types (the Story type in *.stories.tsx)
        '@react-native/metro-config', // resolved by the RN CLI/metro toolchain, never imported by root source
      ],
    },
    'packages/types': {entry: ['src/types/index.ts'], project: ['src/**/*.ts']},
    // test files use their own entry points; excluding avoids false "unused export" noise
    'packages/client': {ignore: ['src/test/**']},
    'packages/server': {
      // scripts are run directly with tsx, never imported
      entry: ['scripts/*.ts'],
      ignore: ['src/test/**'],
    },
    'packages/app': {
      entry: [
        'App.tsx',
        'src/i18n/polyfills.ts',
        // Host React Native Storybook (#991): its own entry chain,
        // reached via index.storybook.js, not via App.tsx.
        'index.storybook.js',
        'Storybook.tsx',
      ],
      project: [
        'src/**/*.ts',
        'src/**/*.tsx',
        '*.tsx',
        '*.js',
        '.rnstorybook/**/*.ts',
        '.rnstorybook/**/*.tsx',
      ],
      ignoreDependencies: [
        '@babel/preset-env', // peer dep of @react-native/babel-preset (resolved at build time)
        '@babel/runtime', // peer dep of react-native (implicit runtime helper)
        '@env', // virtual module resolved by metro.config.js extraNodeModules
        'dotenv', // required in scripts/envShim.cjs (not statically detectable)
        'expo-updates', // native module linked at build time by expo autolinking
        '@react-native-picker/picker', // native module rendered by @spudly/ui's SelectField; declared directly so RN autolinking registers its ViewManager — never imported by app source (#1152)
        'metro-resolver', // required in metro.config.js (knip doesn't scan CJS configs)
        '@tamagui/native', // resolved by Metro for @tamagui/create-menu's native code; not imported directly (#457)
        '@react-native/community-cli-plugin', // loaded dynamically by the React Native CLI at bundle time (RN 0.89 requires it as a direct devDependency); never imported by app source
        '@posthog/cli', // invoked by the native source-map upload build scripts, not imported (#792)
        '@formatjs/intl-localematcher', // imported by @formatjs/intl-pluralrules' polyfill.js at runtime; pinned in app, not imported directly (#889)
        'babel-jest', // jest transform named as a string in jest.config.cjs; shipped with jest
        '@react-native/metro-babel-transformer', // required by metroTransformer.cjs; shipped with the RN metro toolchain
        '@react-native-community/cli-types', // type-only import in react-native.config.cjs; shipped with the RN CLI
      ],
    },
    // svgSoundModuleStub.ts is referenced only by vite/vitest resolve
    // aliases (react-native-svg's native sound module), never imported.
    'packages/web': {
      ignore: ['src/test/**', 'svgSoundModuleStub.ts'],
      ignoreDependencies: [
        'react-native-web', // vite/vitest resolve.alias target for react-native imports, never imported directly
      ],
    },
  },
  ignore: ['**/*.d.ts'], // ambient type declarations have no importable exports
};

export default config;
