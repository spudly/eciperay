import type {Meta, StoryObj} from '@storybook/react-vite';
import {Text} from '@spudly/ui/widgets/data/Text';

import type {SsrState} from '../lib/ssrState.js';

import {AppDocument} from './AppDocument.js';

/**
 * Stories for AppDocument (#1128 tranche 3 backfill): the full
 * HTML document rendered from the React tree for SSR (#984) —
 * doctype/head/body chrome, the root element, the serialized SSR
 * state, and the built bundle's scripts. The story renders it
 * with empty bundle assets and a signed-out SSR state.
 */
const meta: Meta<typeof AppDocument> = {
  title: 'Hosts/Web/AppDocument',
  component: AppDocument,
};

export default meta;
type Story = StoryObj<typeof AppDocument>;

const assets = {scripts: [], styles: []};

const ssrState: SsrState = {
  assets,
  dehydratedState: {queries: [], mutations: []},
  locale: 'en-US',
  session: null,
};

export const SignedOutDocument: Story = {
  args: {
    assets,
    lang: 'en-US',
    ssrState,
    children: <Text>Eciperay app content</Text>,
  },
};
