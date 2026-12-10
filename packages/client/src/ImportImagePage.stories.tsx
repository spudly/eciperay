import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './importImageFixtures.js';
import {ImportImagePage} from './ImportImagePage.js';

/**
 * Stories for the migrated ImportImagePage (#1002, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/ImportImagePage.stories.tsx) beside the
 * page copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there (#1033).
 * The DS stories' two states carry over unchanged — Idle and
 * Loading — because the page is fully controlled: the pick
 * actions are bare intents and the loading flag is
 * story-supplied data, exactly as a host supplies it.
 */
const meta: Meta<typeof ImportImagePage> = {
  title: 'Pages/ImportImagePage',
  component: ImportImagePage,
};

export default meta;
type Story = StoryObj<typeof ImportImagePage>;

const noop = () => {
  /* noop */
};

export const Idle: Story = {
  render: () => (
    <>
      <ImportImagePage
        footer={eciperayFooterFixture}
        onPickCamera={noop}
        onPickLibrary={noop}
      />
    </>
  ),
};

export const Loading: Story = {
  render: () => (
    <>
      <ImportImagePage
        footer={eciperayFooterFixture}
        loading
        onPickCamera={noop}
        onPickLibrary={noop}
      />
    </>
  ),
};
