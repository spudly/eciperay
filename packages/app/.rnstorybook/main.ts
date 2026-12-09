import type {StorybookConfig} from '@storybook/react-native';

const main: StorybookConfig = {
  // The react-native Storybook for the Eciperay host (#991, DS #1137
  // §2): migrated pages' native stories live beside their screens
  // under packages/app/src and run here on-device, mirroring the
  // design system's apps/storybook setup. The web counterpart is
  // packages/web/.storybook.
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  // Required by Storybook Core when it loads this config server-side:
  // Chromatic's RN publish step generates the story manifest via
  // Core's loadStorybook, which fails with
  // MissingFrameworkFieldError without it (evidence: design-system
  // chromatic-rn run 42956366058). The on-device runtime ignores it.
  framework: '@storybook/react-native',
  deviceAddons: [
    '@storybook/addon-ondevice-controls',
    '@storybook/addon-ondevice-actions',
    '@storybook/addon-ondevice-backgrounds',
    '@storybook/addon-ondevice-notes',
  ],
};

export default main;
