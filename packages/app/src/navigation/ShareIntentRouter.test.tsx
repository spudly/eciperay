import React from 'react';
import type {RefObject} from 'react';
import type {NavigationContainerRef} from '@react-navigation/native';
import {render} from '@testing-library/react-native';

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
  test('routes a share once and suppresses a duplicate report of the same delivery', () => {
    mockSession = {user: {id: 'user-1'}};
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = render(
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

    // The native layer reports the same delivery a second time — the
    // singleton refresh racing the router's clear — as a fresh intent
    // object with identical content and no idle observation in between.
    mockHasShareIntent = true;
    mockShareIntent = {...urlShareIntent};
    screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(trackEvents('share_intent_received')).toHaveLength(1);
    expect(trackEvents('share_intent_delivered')).toHaveLength(1);
  });

  test('routes identical content again when it arrives as a new delivery after the channel idles', () => {
    mockSession = {user: {id: 'user-1'}};
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = render(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);

    // The channel idles (the hook reports no intent after the clear /
    // background reset), then the user deliberately shares the same
    // URL again — a new delivery that must go through.
    mockHasShareIntent = false;
    mockShareIntent = emptyShareIntent;
    screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    mockHasShareIntent = true;
    mockShareIntent = {...urlShareIntent};
    screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(2);
    expect(trackEvents('share_intent_received')).toHaveLength(2);
    expect(trackEvents('share_intent_delivered')).toHaveLength(2);
  });

  test('holds a share received signed out and delivers it once when the session arrives', () => {
    mockSession = null;
    mockNavigationHasMainBranch = false;
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = render(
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
    screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(trackEvents('share_intent_delivered')).toHaveLength(1);
  });

  test('holds a share while navigation is not ready and delivers it once when ready', () => {
    mockSession = {user: {id: 'user-1'}};
    mockNavigationHasMainBranch = false;
    mockHasShareIntent = true;
    mockShareIntent = urlShareIntent;
    const navigationRef = makeNavigationRef();
    const screen = render(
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
    screen.rerender(
      <ShareIntentRouter navigationRef={navigationRef} isNavigationReady />,
    );
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(trackEvents('share_intent_delivered')).toHaveLength(1);
  });
});
