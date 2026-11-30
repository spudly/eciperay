import {useFeedbackShortcutEnabled} from '@eciperay/client';

import {POSTHOG_KEY} from '../../lib/env';

// DS 14.1: ProfilePage renders the FeedbackPreferenceView itself from
// the `feedbackPreferenceSection` data prop (#663 tranche 2, DS #890),
// so this module is the section's host logic as a hook, returning the
// data-prop view-model. The app has no analytics-consent state (the
// consent state machine is web-only), so it passes no consent props at
// all — the DS #890 optional consent block renders no consent UI.
// Mirrors web's useProfileFeedbackPreferenceProps.
export const useFeedbackPreferenceProps = () => {
  const {enabled, setEnabled} = useFeedbackShortcutEnabled();
  const analyticsConfigured = POSTHOG_KEY.length > 0;

  return {
    shortcutLabel: 'Show feedback shortcut',
    shortcutDescription:
      'Adds a Feedback tab so you can send product feedback. Submissions are sent to PostHog when you use it.',
    shortcutEnabled: enabled,
    onShortcutEnabledChange: (next: boolean) => {
      setEnabled(next);
    },
    shortcutUnavailable: !analyticsConfigured,
    unavailableHint: analyticsConfigured
      ? null
      : 'Feedback is unavailable because analytics is not configured in this environment.',
  };
};
