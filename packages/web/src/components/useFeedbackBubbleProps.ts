import {
  readAnalyticsConsent,
  useFeedbackShortcutEnabled,
} from '@eciperay/client';
import {createElement, useState} from 'react';
import {useLocation} from 'react-router-dom';

import {POSTHOG_KEY} from '../lib/env.js';
import type {AppShellPageFeedbackBubble} from '../pages/AppShellPage.js';

import {FeedbackForm} from './FeedbackForm.js';

const canShowFeedbackBubble = () =>
  POSTHOG_KEY.length > 0 && readAnalyticsConsent() === 'accepted';

/**
 * Host wiring for the DS feedback bubble (#669, DS #876; v17
 * adoption for #891): @spudly/ui 17 removed the FeedbackBubbleView
 * root export (DS #1046) — the AppShellPage now renders the bubble
 * itself from its `feedbackBubble` prop, so the host supplies only
 * the gating (feedback shortcut enabled + analytics consent
 * accepted + a configured PostHog key), the open state, and the
 * feedback form content (the FeedbackForm host, which closes the
 * panel through this state on submit or cancel) as that prop's
 * children. Returns null when the bubble must not show.
 */
export const useFeedbackBubbleProps =
  (): AppShellPageFeedbackBubble | null => {
    const {enabled} = useFeedbackShortcutEnabled();
    const location = useLocation();
    const [open, setOpen] = useState(false);

    if (!enabled || !canShowFeedbackBubble()) {
      return null;
    }

    return {
      open,
      onToggle: () => {
        setOpen(current => !current);
      },
      children: createElement(FeedbackForm, {
        route: location.pathname,
        onSubmitted: () => {
          setOpen(false);
        },
        onCancel: () => {
          setOpen(false);
        },
      }),
    };
  };
