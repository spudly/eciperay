import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import type {Meta, StoryObj} from '@storybook/react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ComponentProps} from 'react';

import {HomeScreen} from './HomeScreen';

/**
 * Stories for HomeScreen (#1128 tranche 6 backfill): the home
 * screen feeds the design system's HomePage from the
 * recently-viewed recipes query, which reads the on-device view
 * history. The screen uses useFocusEffect, so the story mounts
 * it inside its own navigation container; Storybook has no view
 * history and no API server, so the query settles empty and the
 * settled story is the home page's empty state; populated rows
 * and the log-cook form stay covered by the screen's tests. The
 * tab props are inert stand-ins: nothing at rest navigates.
 */
const meta: Meta<typeof HomeScreen> = {
  title: 'Hosts/Native/HomeScreen',
  component: HomeScreen,
};

export default meta;
type Story = StoryObj<typeof HomeScreen>;

type ScreenProps = ComponentProps<typeof HomeScreen>;

const storyRoute = {
  key: 'Home-story',
  name: 'Home',
  params: undefined,
} as unknown as ScreenProps['route'];

const storyNavigation = {
  navigate: () => {
    // Inert: the story has no tab bar to navigate.
  },
  setOptions: () => {
    // Inert: the story has no header to configure.
  },
} as unknown as ScreenProps['navigation'];

const storyQueryClient = () =>
  new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });

const Stack = createNativeStackNavigator();

export const Empty: Story = {
  render: () => (
    <QueryClientProvider client={storyQueryClient()}>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{headerShown: false}}>
          <Stack.Screen name="Home">
            {() => (
              <HomeScreen
                route={storyRoute}
                navigation={storyNavigation}
              />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
    </QueryClientProvider>
  ),
};
