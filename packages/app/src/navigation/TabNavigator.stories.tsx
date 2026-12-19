import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import {AppFeedbackPreferenceProvider} from '../context/AppFeedbackPreferenceProvider';

import {TabNavigator} from './TabNavigator';
import type {RootStackParamList} from './types';

/**
 * Stories for TabNavigator (#1128 tranche 5 backfill): the
 * signed-in tab navigator renders inside the design system's
 * AppShellPage, which draws the one bottom bar from the live
 * navigation state. The navigator reads its navigation and
 * state from a parent route named Main, so the story mounts it
 * exactly as the root navigator does — a Main screen inside a
 * navigation container, under the feedback-preference provider
 * and a never-retrying query client, whose admin/profile
 * queries fail quietly against the absent API server. The
 * settled story is the shell over the Home tab; tab behavior
 * stays covered by the screens' tests.
 */
const meta: Meta<typeof TabNavigator> = {
  title: 'Hosts/Native/TabNavigator',
  component: TabNavigator,
};

export default meta;
type Story = StoryObj<typeof TabNavigator>;

const Stack = createNativeStackNavigator<RootStackParamList>();

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

export const Tabs: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <AppFeedbackPreferenceProvider>
        <NavigationContainer>
          <Stack.Navigator screenOptions={{headerShown: false}}>
            <Stack.Screen
              name="Main"
              component={TabNavigator}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </AppFeedbackPreferenceProvider>
    </QueryClientProvider>
  ),
};
