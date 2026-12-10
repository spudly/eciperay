import type {Meta, StoryObj} from '@storybook/react-vite';

import {eciperayFooterFixture} from './importTextFixtures.js';
import {ImportTextPage} from './ImportTextPage.js';

/**
 * Stories for the migrated ImportTextPage (#1004, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/ImportTextPage.stories.tsx) beside the
 * page copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there (#1033).
 * The DS stories' three states carry over unchanged — Empty,
 * Preloaded, and WithError — because the page's text state is
 * local: the submit action is a bare intent and the preloaded
 * text and error are story-supplied data, exactly as a host
 * supplies them.
 */
const meta: Meta<typeof ImportTextPage> = {
  title: 'Pages/ImportTextPage',
  component: ImportTextPage,
};

export default meta;
type Story = StoryObj<typeof ImportTextPage>;

const noop = () => {
  /* noop */
};

export const Empty: Story = {
  render: () => (
    <>
      <ImportTextPage footer={eciperayFooterFixture} onSubmit={noop} />
    </>
  ),
};

export const Preloaded: Story = {
  render: () => (
    <>
      <ImportTextPage
        footer={eciperayFooterFixture}
        initialText={
          "Grandma's Tomato Soup\n\n2 cans crushed tomatoes\n1 yellow onion, diced\n2 cloves garlic, minced\n\nSoften the onion and garlic, add the tomatoes, and simmer 30 minutes."
        }
        onSubmit={noop}
      />
    </>
  ),
};

export const WithError: Story = {
  render: () => (
    <>
      <ImportTextPage
        error="We couldn't find a recipe in that text. Check it and try again."
        footer={eciperayFooterFixture}
        onSubmit={noop}
      />
    </>
  ),
};
