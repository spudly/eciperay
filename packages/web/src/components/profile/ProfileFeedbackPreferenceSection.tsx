import {
  clearAnalyticsConsent,
  identifyAnalyticsUser,
  readAnalyticsConsent,
  subscribeAnalyticsConsent,
  useAuth,
  useFeedbackShortcutEnabled,
  writeAnalyticsConsent,
  type AnalyticsConsentStatus,
} from '@eciperay/client';
import type {ProfilePageFeedbackPreference} from '@spudly/ui/pages/eciperay/ProfilePage';
import {useEffect, useState} from 'react';

import {analytics, disablePostHog, enablePostHog} from '../../lib/analytics.js';
import {POSTHOG_KEY} from '../../lib/env.js';

const CONSENT_LABELS: Record<AnalyticsConsentStatus, string> = {
  accepted: 'Accepted',
  declined: 'Declined',
};

// DS 14.1: ProfilePage renders the FeedbackPreferenceView itself from
// the `feedbackPreferenceSection` data prop (#663 tranche 2, DS #890),
// so this module is the section's host logic as a hook — the consent
// state machine stays web-side (eciperay#256/#299 — enabling the
// shortcut always re-presents the consent prompt; declining or
// withdrawing consent forces the preference off) — returning the
// data-prop view-model.
export const useProfileFeedbackPreferenceProps =
  (): ProfilePageFeedbackPreference => {
    const {enabled, setEnabled} = useFeedbackShortcutEnabled();
    const {session} = useAuth();
    const analyticsConfigured = POSTHOG_KEY.length > 0;
    const [consent, setConsent] = useState<AnalyticsConsentStatus | null>(
      readAnalyticsConsent,
    );
    const [consentPromptOpen, setConsentPromptOpen] = useState(false);

    // Follow consent changes made on other surfaces (the banner, the
    // privacy choices page, another tab) while Profile is open, so the
    // displayed state and the withdraw action stay accurate (#408).
    useEffect(
      () =>
        subscribeAnalyticsConsent(status => {
          setConsent(status);
        }),
      [],
    );
    const [error, setError] = useState<string | null>(null);

    const acceptConsent = () => {
      writeAnalyticsConsent('accepted');
      enablePostHog();
      if (session) {
        identifyAnalyticsUser(analytics, session);
      }
      setConsent('accepted');
      setConsentPromptOpen(false);
      setError(null);
    };

    const declineConsent = () => {
      writeAnalyticsConsent('declined');
      // If PostHog was already enabled this session (consent previously
      // accepted), stop collection immediately rather than at next reload.
      disablePostHog();
      setConsent('declined');
      setConsentPromptOpen(false);
      if (enabled) {
        // The shortcut cannot send feedback without analytics consent, so
        // declining consent forces the preference off rather than leaving it
        // on with no visible effect.
        setEnabled(false);
        setError(
          'The feedback shortcut needs analytics consent to send feedback, so it has been turned off.',
        );
      }
    };

    const withdrawConsent = () => {
      clearAnalyticsConsent();
      // Withdrawing returns the browser to undecided; analytics stops now,
      // and (like declining) the feedback shortcut cannot stay on without
      // consent, so it is forced off with the same explanation (#408/#256).
      disablePostHog();
      setConsent(null);
      setConsentPromptOpen(false);
      if (enabled) {
        setEnabled(false);
        setError(
          'The feedback shortcut needs analytics consent to send feedback, so it has been turned off.',
        );
      }
    };

    const handleToggle = (next: boolean) => {
      setError(null);
      if (!next) {
        setEnabled(false);
        setConsentPromptOpen(false);
        return;
      }
      setEnabled(true);
      // Forced re-consent (Stephen's decision on #256): enabling the shortcut
      // always re-presents the consent prompt, even when a consent decision
      // already exists, so the requirement is never a hidden gate.
      setConsentPromptOpen(true);
    };

    return {
      title: 'Preferences',
      shortcutLabel: 'Show feedback shortcut',
      shortcutDescription:
        'Adds a floating feedback button so you can send product feedback. Submissions are sent to PostHog when you use it.',
      shortcutEnabled: enabled,
      onShortcutEnabledChange: handleToggle,
      shortcutUnavailable: !analyticsConfigured,
      unavailableHint: analyticsConfigured
        ? null
        : 'Feedback is unavailable because analytics is not configured in this environment.',
      consent: consent === null ? null : consent === 'accepted',
      consentStatusText: `Analytics consent: ${consent ? CONSENT_LABELS[consent] : 'Not set'}`,
      consentPromptOpen,
      consentPromptText:
        'The feedback shortcut sends feedback through PostHog, which needs your analytics consent. Accept to keep the shortcut on, or decline to turn it off.',
      onAcceptConsent: acceptConsent,
      onDeclineConsent: declineConsent,
      onWithdrawConsent: consent ? withdrawConsent : undefined,
      acceptLabel: 'Accept',
      declineLabel: 'Decline',
      acceptLongLabel: 'Accept analytics consent',
      declineLongLabel: 'Decline analytics consent',
      withdrawLabel: 'Withdraw analytics consent',
      choicesHintBefore: 'Manage your choice at any time on the ',
      choicesLinkLabel: 'privacy choices page',
      choicesHref: '/privacy/consent',
      error,
    };
  };
