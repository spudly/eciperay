import {
  readAnalyticsConsent,
  useFeedbackShortcutEnabled,
} from '@eciperay/client';
import {FeedbackBubbleView} from '@spudly/ui';
import {useState} from 'react';
import {Outlet, useLocation} from 'react-router-dom';

import {POSTHOG_KEY} from '../lib/env.js';

import {FeedbackForm} from './FeedbackForm.js';

const canShowFeedbackBubble = () =>
  POSTHOG_KEY.length > 0 && readAnalyticsConsent() === 'accepted';

/**
 * Host wiring for the DS feedback-bubble surface (#669, DS #876): the
 * bubble + panel chrome is the DS `FeedbackBubbleView` from @spudly/ui;
 * the host keeps only the gating (feedback shortcut enabled + analytics
 * consent accepted + a configured PostHog key), the open state, and the
 * feedback form content (the FeedbackForm host, which closes the panel
 * through this state on submit or cancel).
 */
const FeedbackBubbleMount = () => {
  const {enabled} = useFeedbackShortcutEnabled();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  if (!enabled || !canShowFeedbackBubble()) {
    return null;
  }

  return (
    <FeedbackBubbleView
      open={open}
      onToggle={() => {
        setOpen(current => !current);
      }}
    >
      <FeedbackForm
        route={location.pathname}
        onSubmitted={() => {
          setOpen(false);
        }}
        onCancel={() => {
          setOpen(false);
        }}
      />
    </FeedbackBubbleView>
  );
};

// The root layout above every route. The consent and install
// banners are no longer mounted here (#665, DS #879): the DS
// AppShellPage renders them from data props inside the shell
// every in-shell route composes through (see AppShell).
export const RootLayout = () => (
  <>
    <Outlet />
    <FeedbackBubbleMount />
  </>
);
