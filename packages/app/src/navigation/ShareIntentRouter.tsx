import {useAuth} from '@eciperay/client';
import type {NavigationContainerRef} from '@react-navigation/native';
import {useShareIntent} from 'expo-share-intent';
import {useEffect, useRef} from 'react';
import type {RefObject} from 'react';
import {AppState} from 'react-native';

import {analytics} from '../lib/analytics';
import {
  classifySharePayload,
  consumeShareDelivery,
  holdPendingSharePayload,
  noteShareChannelIdle,
  noteShareChannelRefresh,
  peekPendingSharePayload,
  takePendingSharePayload,
} from '../lib/shareIntent';
import type {ClassifiedSharePayload} from '../lib/shareIntent';

import type {RootStackParamList} from './types';

type ShareIntentRouterProps = {
  navigationRef: RefObject<NavigationContainerRef<RootStackParamList> | null>;
  isNavigationReady: boolean;
};

// Routes a classified share into the Add tab's matching import screen.
// The nested navigate names the root stack's Main (tab navigator), the
// Add tab, and finally the import screen inside the Add stack.
const navigateToShareTarget = (
  navigationRef: ShareIntentRouterProps['navigationRef'],
  payload: ClassifiedSharePayload,
): boolean => {
  const navigation = navigationRef.current;
  if (!navigation || !navigation.isReady()) {
    return false;
  }
  // The Main branch only exists while a session is signed in; dispatching
  // before it mounts would drop the share, so the caller retries.
  const hasMainBranch = (navigation.getRootState()?.routes ?? []).some(
    route => route.name === 'Main',
  );
  if (!hasMainBranch) {
    return false;
  }
  if (payload.kind === 'url') {
    navigation.navigate('Main', {
      screen: 'Add',
      params: {screen: 'ImportUrl', params: {sharedUrl: payload.url}},
    });
  } else if (payload.kind === 'text') {
    navigation.navigate('Main', {
      screen: 'Add',
      params: {screen: 'ImportText', params: {sharedText: payload.text}},
    });
  } else if (payload.kind === 'image') {
    navigation.navigate('Main', {
      screen: 'Add',
      params: {
        screen: 'ImportImage',
        params: {
          sharedImagePaths: payload.files
            .map(file => file.path)
            .filter((path): path is string => Boolean(path)),
        },
      },
    });
  }
  return true;
};

// Consumes expo-share-intent (#749, Android + iOS): a share that arrives
// while signed in routes straight to the matching import screen; a
// share that arrives signed out is classified, held in memory (see
// lib/shareIntent), and routed once the session appears — the Auth
// stack stays on screen in the meantime.
export const ShareIntentRouter = ({
  navigationRef,
  isNavigationReady,
}: ShareIntentRouterProps) => {
  const {session} = useAuth();
  const {hasShareIntent, shareIntent, resetShareIntent} = useShareIntent();
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Feed the duplicate guard the two delivery-lifecycle signals it
  // distinguishes reports by (#1097): backgrounding is a hard
  // new-delivery boundary, and each return to 'active' is when the
  // hook refreshes from the native singleton — the only moment a
  // just-delivered intent can be re-read and reported a second time.
  // The hook's own state going idle is neither signal: the router's
  // resetShareIntent() below produces it after every delivery, and a
  // delayed re-read report can still follow it. A fresh native
  // delivery needs no refresh at all (Android multi-window shares
  // arrive while both apps stay resumed), so an identical report
  // with no refresh since the last boundary is routed as new.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        noteShareChannelRefresh();
      } else if (nextState === 'background' || nextState === 'inactive') {
        noteShareChannelIdle();
      }
    });
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!hasShareIntent) {
      return;
    }
    const payload = classifySharePayload({
      text: shareIntent.text,
      webUrl: shareIntent.webUrl,
      files: shareIntent.files,
    });
    // One warm share can be reported twice by the native layer (the
    // module's direct OnNewIntent delivery plus the singleton refresh);
    // a duplicate report is cleared without routing or recording it a
    // second time (#1097).
    if (payload.kind !== 'none' && !consumeShareDelivery(payload)) {
      resetShareIntent();
      return;
    }
    // Stage telemetry for #1097 (share opens Home and nothing happens):
    // record each stage with shape only — never the shared content —
    // so a failed share can be traced to receipt, classification,
    // holding, or navigation from PostHog alone.
    analytics.track('share_intent_received', {
      kind: payload.kind,
      has_text: Boolean(shareIntent.text?.trim()),
      has_web_url: Boolean(shareIntent.webUrl?.trim()),
      file_count: shareIntent.files?.length ?? 0,
      signed_in: Boolean(session),
    });
    // Clear the native intent as soon as it is classified so it is
    // never delivered twice; the classified payload is what lives on.
    resetShareIntent();
    if (payload.kind === 'none') {
      return;
    }
    if (!session) {
      analytics.track('share_intent_held', {kind: payload.kind, reason: 'signed_out'});
      holdPendingSharePayload(payload);
      return;
    }
    if (!navigateToShareTarget(navigationRef, payload)) {
      // Navigation (or the Main branch) is not up yet — hold the
      // payload and let the session effect below deliver it.
      analytics.track('share_intent_held', {kind: payload.kind, reason: 'navigation_not_ready'});
      holdPendingSharePayload(payload);
    } else {
      analytics.track('share_intent_delivered', {kind: payload.kind});
    }
  }, [hasShareIntent, shareIntent, resetShareIntent, session, navigationRef]);

  useEffect(() => {
    if (!session || !isNavigationReady) {
      return;
    }
    if (peekPendingSharePayload() === null) {
      return;
    }
    let attempts = 0;
    const deliver = () => {
      const payload = peekPendingSharePayload();
      if (payload === null) {
        return;
      }
      if (navigateToShareTarget(navigationRef, payload)) {
        takePendingSharePayload();
        analytics.track('share_intent_delivered', {kind: payload.kind, attempts});
        return;
      }
      attempts += 1;
      // The Main branch mounts in the same commit as the session, but
      // on a cold start it can lag well past a few retries — the old
      // 5-attempt cap (~1.25s) silently dropped the share on Home
      // (#1097). Keep retrying while the payload is held; delivery,
      // unmount, or a newer share taking the hold ends the loop.
      retryTimerRef.current = setTimeout(deliver, 250);
    };
    deliver();
    return () => {
      if (retryTimerRef.current !== null) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [session, isNavigationReady, navigationRef]);

  return null;
};
