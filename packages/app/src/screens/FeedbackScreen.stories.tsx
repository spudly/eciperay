import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import type {Meta, StoryObj} from '@storybook/react-native';

import {FeedbackScreen} from './FeedbackScreen';

/**
 * Stories for FeedbackScreen (#1128 tranche 6 backfill): the
 * feedback screen reads the active route name from the
 * navigation state and passes it to the FeedbackForm host, so
 * the story mounts it as a screen inside its own navigation
 * container (the composition the app itself uses). The
 * Storybook preview carries no auth provider, so the auth
 * context settles signed-out and the settled story is the empty
 * feedback form; submitting stays covered by the host's tests.
 */
const meta: Meta<typeof FeedbackScreen> = {
  title: 'Hosts/Native/FeedbackScreen',
  component: FeedbackScreen,
};

export default meta;
type Story = StoryObj<typeof FeedbackScreen>;

const Stack = createNativeStackNavigator();

export const Form: Story = {
  render: () => (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        <Stack.Screen
          name="Feedback"
          component={FeedbackScreen}
        />
      </Stack.Navigator>
    </NavigationContainer>
  ),
};
