import React from 'react';
import type {RefObject} from 'react';
import type {NavigationContainerRef} from '@react-navigation/native';
import {render} from '@testing-library/react-native';
import {AppState} from 'react-native';
import type {AppStateStatus} from 'react-native';

import {
  clearLastConsumedShare,
  clearPendingSharePayload,
} from '../lib/shareIntent';

import {ShareIntentRouter} from './ShareIntentRouter';
import type {RootStackParamList} from './types';

const mockTrack = jest.fn();
const mockNavigate = jest.fn();
const mockResetShareIntent = jest.fn();

type MockShareIntent = {
  text: string | null;
  webUrl: string | null;
  files: null;
  type: 'weburl' | 'text' | null;
};

const emptyShareIntent: MockShareIntent = {
  text: null,
  webUrl: null,
  files: null,
  type: null,
};

const urlShareIntent: MockShareIntent = {
  text: 'https://example.com/recipe',
  webUrl: 'https://example.com/recipe',
  files: null,
  type: 'weburl',
};

let mockSession: {user: {id: string}} | null = null;
let mockHasShareIntent = false;
let mockShareIntent: MockShareIntent = emptyShareIntent;
let mockNavigationHasMainBranch = true;
let mockAppStateChange:
  | ((nextState: AppStateStatus) => void)
  | undefined;

jest.mock('@eciperay/client', () => ({
  useAuth: () => ({session: mockSession}),
}));

jest.mock('expo-share-intent', () => ({
  useShareIntent: () => ({
    isReady: true,
    hasShareIntent: mockHasShareIntent,
    shareIntent: mockShareIntent,
    resetShareIntent: mockResetShareIntent,
    error: null,
  }),
}));

jest.mock('../lib/analytics', () => ({
  analytics: {
    track: (...args: unknown[]) => mockTrack(...args),
  },
}));

const makeNavigationRef = (): RefObject<
  NavigationContainerRef<RootStackParamList> | null
> => ({
  current: {
    isReady: () => true,
    getRootState: () => ({
      routes: mockNavigationHasMainBranch ? [{name: 'Main'}] : [{name: 'Auth'}],
    }),
    navigate: mockNavigate,
  } as unknown as NavigationContainerRef<RootStackParamList>,
});

const trackEvents = (name: string) =>
  mockTrack.mock.calls.filter(([event]) => event === name);

beforeEach(() => {
  jest.clearAllMocks();
  clearLastConsumedShare();
  clearPendingSharePayload();
  mockSession = null;
  mockHasShareIntent = false;
  mockShareIntent = emptyShareIntent;
  mockNavigationHasMainBranch = true;
  mockAppStateChange = undefined;
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_type, handler) => {
      mockAppStateChange = handler;
      return {remove: jest.fn()} as unknown as ReturnType<
        typeof AppState.addEventListener
      >;
    });
  // Clearing the intent is what flips the hook to hasShareIntent=false
  // on the next render in the real module.
  mockResetShareIntent.mockImplementation(() => {
    mockHasShareIntent = false;
  });
});

describe('ShareIntentRouter', () => {
  // Regression test for #1097: if the router-level duplicate guard is
  // removed, the second report below navigates and records telemetry a
  // second time and this test fails.
  test('routes a share once and suppresses a duplicate report of the same delivery', async () => {
    mockSession = {user: {id: 'user-1'}};
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = await render(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('Main', {
      screen: 'Add',
      params: {
        screen: 'ImportUrl',
        params: {sharedUrl: 'https://example.com/recipe'},
      },
    });
    expect(trackEvents('share_intent_received')).toHaveLength(1);
    expect(trackEvents('share_intent_delivered')).toHaveLength(1);

    // The native layer reports the same delivery a second time: the
    // return to 'active' makes the hook refresh from the singleton
    // MainActivity stored the intent in, and that re-read — racing
    // the router's clear — reports a fresh intent object with
    // identical content.
    mockAppStateChange?.('active');
    mockHasShareIntent = true;
    mockShareIntent = {...urlShareIntent};
    await screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(trackEvents('share_intent_received')).toHaveLength(1);
    expect(trackEvents('share_intent_delivered')).toHaveLength(1);
  });

  // Regression test for the Copilot finding on #1197: the router's own
  // resetShareIntent() clears the hook state, so rendering that
  // reset-induced false state must NOT re-arm the duplicate guard —
  // a delayed singleton report that arrives after it is still the
  // same delivery and must stay suppressed.
  test('suppresses a delayed duplicate that arrives after the reset-induced idle state renders', async () => {
    mockSession = {user: {id: 'user-1'}};
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = await render(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);

    // The return to 'active' fires the hook's singleton refresh,
    // which reads the stored intent before the router's clear lands.
    mockAppStateChange?.('active');

    // The router's reset renders: the hook now reports no intent.
    // This false state is router-induced, not a new-delivery boundary.
    mockHasShareIntent = false;
    mockShareIntent = emptyShareIntent;
    await screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );

    // The refresh's delayed report of the same delivery arrives now.
    mockHasShareIntent = true;
    mockShareIntent = {...urlShareIntent};
    await screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(trackEvents('share_intent_received')).toHaveLength(1);
    expect(trackEvents('share_intent_delivered')).toHaveLength(1);
  });

  // Regression test for the second Copilot finding on #1197: in
  // Android multi-window both apps stay resumed, so a user can share
  // the same URL twice with no background/'active' cycle in between.
  // The second share is a fresh native delivery (a new onNewIntent),
  // not a refresh re-read — no refresh runs while the app stays
  // active — so it must be routed, not suppressed as a duplicate.
  test('routes two separate identical shares while the app remains active', async () => {
    mockSession = {user: {id: 'user-1'}};
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = await render(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);

    // The router's reset renders (the hook reports no intent), with
    // no AppState transition at any point in this test.
    mockHasShareIntent = false;
    mockShareIntent = emptyShareIntent;
    await screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );

    // The user shares the same URL again from the still-resumed
    // source app: a new native delivery of identical content.
    mockHasShareIntent = true;
    mockShareIntent = {...urlShareIntent};
    await screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(2);
    expect(trackEvents('share_intent_received')).toHaveLength(2);
    expect(trackEvents('share_intent_delivered')).toHaveLength(2);
  });

  test('routes identical content again when it arrives as a new delivery after the app backgrounds', async () => {
    mockSession = {user: {id: 'user-1'}};
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = await render(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);

    // A genuine new-delivery boundary: the user leaves the app (it
    // backgrounds — the hook resets on background and reports no
    // intent), then deliberately shares the same URL again.
    mockAppStateChange?.('background');
    mockHasShareIntent = false;
    mockShareIntent = emptyShareIntent;
    await screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    mockAppStateChange?.('active');
    mockHasShareIntent = true;
    mockShareIntent = {...urlShareIntent};
    await screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(2);
    expect(trackEvents('share_intent_received')).toHaveLength(2);
    expect(trackEvents('share_intent_delivered')).toHaveLength(2);
  });

  test('holds a share received signed out and delivers it once when the session arrives', async () => {
    mockSession = null;
    mockNavigationHasMainBranch = false;
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = await render(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(trackEvents('share_intent_received')).toHaveLength(1);
    expect(trackEvents('share_intent_held')).toHaveLength(1);
    expect(trackEvents('share_intent_held')[0]?.[1]).toMatchObject({
      reason: 'signed_out',
    });

    mockSession = {user: {id: 'user-1'}};
    mockNavigationHasMainBranch = true;
    await screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(trackEvents('share_intent_delivered')).toHaveLength(1);
  });

  test('holds a share while navigation is not ready and delivers it once when ready', async () => {
    mockSession = {user: {id: 'user-1'}};
    mockNavigationHasMainBranch = false;
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = await render(
      <ShareIntentRouter
        navigationRef={navigationRef}
        isNavigationReady={false}
      />,
    );
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(trackEvents('share_intent_held')).toHaveLength(1);
    expect(trackEvents('share_intent_held')[0]?.[1]).toMatchObject({
      reason: 'navigation_not_ready',
    });

    mockNavigationHasMainBranch = true;
    await screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(trackEvents('share_intent_delivered')).toHaveLength(1);
  });
});
