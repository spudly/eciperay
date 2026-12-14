import type {Meta, StoryObj} from '@storybook/react-vite';
import {useState, type FC} from 'react';
import {Text} from 'tamagui';

import {eciperayFooterFixture} from './importUrlFixtures.js';
import {ImportUrlPage} from './ImportUrlPage.js';

/**
 * Stories for the migrated ImportUrlPage (#1005, DS #1137), adapted
 * from design-system `main` beside the page copy; they run in the web
 * host's Storybook (#991), which globs @eciperay/client stories since
 * #1033. The two states carry over — Filled and Interactive — because
 * the page is fully controlled (URL and callbacks are story-supplied).
 * The Interactive demo's counter uses Tamagui Text (the host stand-in
 * other stories use), since DS widgets are not package exports.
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
type InteractiveDemoProps = Record<string, never>;

const InteractiveDemo: FC<InteractiveDemoProps> = () => {
  const [url, setUrl] = useState(
    'https://example.com/recipes/mushroom-stroganoff',
  );
  const [submitted, setSubmitted] = useState(0);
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
      <Text>Submitted {submitted} times</Text>
    </>
  );
};

export const Interactive: Story = {
  render: () => (
    <>
      <InteractiveDemo />
    </>
  ),
};
