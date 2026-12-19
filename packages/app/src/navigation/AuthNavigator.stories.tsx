import {NavigationContainer} from '@react-navigation/native';
import type {Meta, StoryObj} from '@storybook/react-native';

import {AuthNavigator} from './AuthNavigator';

/**
 * Stories for AuthNavigator (#1128 tranche 5 backfill): the
 * signed-out stack (SignIn / SignUp / ForgotPassword) the root
 * navigator mounts when there is no session. The story mounts
 * it inside its own navigation container — the root navigator
 * supplies the container in the app — so the settled story is
 * the SignIn screen; the auth flows stay covered by the
 * screens' tests.
 */
const meta: Meta<typeof AuthNavigator> = {
  title: 'Hosts/Native/AuthNavigator',
  component: AuthNavigator,
};

export default meta;
type Story = StoryObj<typeof AuthNavigator>;

export const SignedOut: Story = {
  render: () => (
    <NavigationContainer>
      <AuthNavigator />
    </NavigationContainer>
  ),
};
