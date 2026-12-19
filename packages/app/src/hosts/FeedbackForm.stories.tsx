import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import type {Meta, StoryObj} from '@storybook/react-native';

import {FeedbackForm} from './FeedbackForm';

/**
 * Stories for FeedbackForm (#1128 tranche 5 backfill): the app
 * host wires the @eciperay/client FeedbackPage to the auth
 * session and the analytics client's feedback submission. The
 * form uses useFocusEffect, so the story mounts it as a screen
 * inside its own navigation container (the app's FeedbackScreen
 * composition); the Storybook preview carries no auth provider,
 * so the auth context settles signed-out and the settled story
 * is the empty feedback form — submitting stays covered by the
 * host's tests.
 */
const meta: Meta<typeof FeedbackForm> = {
  title: 'Hosts/Native/FeedbackForm',
  component: FeedbackForm,
};

export default meta;
type Story = StoryObj<typeof FeedbackForm>;

const Stack = createNativeStackNavigator();

export const Form: Story = {
  render: () => (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        <Stack.Screen name="Feedback">
          {() => <FeedbackForm route="/feedback" />}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  ),
};
