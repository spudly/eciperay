import {AuthProvider} from '@eciperay/client';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import type {Meta, StoryObj} from '@storybook/react-vite';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {Text} from '@spudly/ui/widgets/data/Text';

import {AuthGuard} from './AuthGuard.js';

/**
 * Stories for AuthGuard (#1128 tranche 3 backfill): the route
 * guard redirects signed-out viewers to /login and renders the
 * outlet for signed-in viewers; while auth resolves it renders
 * nothing (#667). The Supabase client is an inert stand-in whose
 * session lookup never resolves, so the settled stories pass
 * their session up front via initialSession (the tranche 2
 * AuthProvider story pattern).
 */
const meta: Meta<typeof AuthGuard> = {
  title: 'Hosts/Web/AuthGuard',
  component: AuthGuard,
};

export default meta;
type Story = StoryObj<typeof AuthGuard>;

const storySupabase = {
  auth: {
    getSession: () =>
      new Promise(() => {
        // Never resolves: the story's state comes from initialSession.
      }),
    onAuthStateChange: () => ({
      data: {
        subscription: {
          unsubscribe: () => {
            // Inert: the fake subscription has nothing to tear down.
          },
        },
      },
    }),
  },
} as unknown as SupabaseClient;

const storySession = {
  access_token: 'story-access-token',
  refresh_token: 'story-refresh-token',
  expires_in: 3600,
  token_type: 'bearer',
  user: {id: 'user-1'},
} as unknown as Session;

const renderGuarded = (initialSession?: Session | null) => (
  <AuthProvider
    supabase={storySupabase}
    {...(initialSession === undefined ? {} : {initialSession})}
  >
    <MemoryRouter initialEntries={['/recipes']}>
      <Routes>
        <Route element={<AuthGuard />}>
          <Route
            path="/recipes"
            element={<Text>Protected recipes page</Text>}
          />
        </Route>
        <Route
          path="/login"
          element={<Text>Sign in page</Text>}
        />
      </Routes>
    </MemoryRouter>
  </AuthProvider>
);

export const SignedIn: Story = {
  render: () => renderGuarded(storySession),
};

export const SignedOut: Story = {
  render: () => renderGuarded(null),
};

export const Loading: Story = {
  render: () => renderGuarded(),
};
