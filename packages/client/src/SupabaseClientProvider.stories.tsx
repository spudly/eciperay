import {Text} from '@spudly/ui/widgets/data/Text';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import type {FC} from 'react';

import {
  SupabaseClientProvider,
  useSupabaseClient,
} from './SupabaseClientProvider.js';

/**
 * Stories for SupabaseClientProvider (#1128 tranche 2 backfill): the
 * provider hands the host's Supabase client to descendants through
 * context (#984); the story's consumer reads it back with
 * useSupabaseClient. The client here is an inert stand-in — the story
 * never calls it. They run in the web host's Storybook, which globs
 * @eciperay/client stories since #1033.
 */
const meta: Meta<typeof SupabaseClientProvider> = {
  title: 'Providers/SupabaseClientProvider',
  component: SupabaseClientProvider,
};

export default meta;
type Story = StoryObj<typeof SupabaseClientProvider>;

const storyClient = {} as unknown as SupabaseClient;

const ClientProbe: FC = () => {
  const client = useSupabaseClient();
  return (
    <Text>
      {client === storyClient
        ? 'Supabase client provided through context'
        : 'Unexpected client'}
    </Text>
  );
};

export const Default: Story = {
  render: () => (
    <SupabaseClientProvider client={storyClient}>
      <ClientProbe />
    </SupabaseClientProvider>
  ),
};
