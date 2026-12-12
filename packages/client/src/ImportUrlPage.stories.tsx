import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState} from 'react';
import {Text} from 'tamagui';

import {eciperayFooterFixture} from './importUrlFixtures.js';
import {ImportUrlPage} from './ImportUrlPage.js';

/**
 * Stories for the migrated ImportUrlPage (#1005, DS #1137),
 * adapted from spudly/design-system `main`
 * (src/pages/eciperay/ImportUrlPage.stories.tsx) beside the
 * page copy; they run in the web host's Storybook, which globs
 * @eciperay/client stories since the pages moved there (#1033).
 * The DS stories' two states carry over unchanged — Filled and
 * Interactive — because the page is fully controlled: the URL
 * value and its change callback are story-supplied data,
 * exactly as a host supplies them. The DS Interactive demo's
 * Col/Text counter is rendered with Tamagui's Text here (the
 * host story stand-in other client stories use), since the DS
 * widgets are not package exports.
 */
const meta: Meta<typeof ImportUrlPage> = {
  title: 'Pages/ImportUrlPage',
  component: ImportUrlPage,
};

export default meta;
type Story = StoryObj<typeof ImportUrlPage>;

const noop = () => {
  /* noop */
};

export const Filled: Story = {
  render: () => (
    <>
      <ImportUrlPage
        footer={eciperayFooterFixture}
        url="https://example.com/recipes/mushroom-stroganoff"
        onUrlChange={noop}
        onSubmit={noop}
      />
    </>
  ),
};

/**
 * Stateful: the URL field is editable and every submit (Import
 * button or Enter in the field) increments the counter under the
 * page, so the Enter-to-submit wiring is observable in Storybook
 * — clearing the field first shows Enter doing nothing.
 */
function InteractiveDemo() {
  const [url, setUrl] = useState(
    'https://example.com/recipes/mushroom-stroganoff',
  );
  const [submitted, setSubmitted] = useState(0);
  const submittedLabel = `Submitted ${submitted} times`;
  return (
    <>
      <ImportUrlPage
        footer={eciperayFooterFixture}
        url={url}
        onUrlChange={setUrl}
        onSubmit={() => {
          setSubmitted(current => current + 1);
        }}
      />
      <Text>{submittedLabel}</Text>
    </>
  );
}

export const Interactive: Story = {
  render: () => (
    <>
      <InteractiveDemo />
    </>
  ),
};
