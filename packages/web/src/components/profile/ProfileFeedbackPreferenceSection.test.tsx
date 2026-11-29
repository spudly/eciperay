import {readAnalyticsConsent} from '@eciperay/client';
import {act, renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createWrapper} from '../../test/testUtils.js';

import {useProfileFeedbackPreferenceProps} from './ProfileFeedbackPreferenceSection.js';

const mockEnv = vi.hoisted(() => ({POSTHOG_KEY: 'phc_test'}));

vi.mock('../../lib/env.js', async importOriginal => {
  const actual = await importOriginal<typeof import('../../lib/env.js')>();
  return {
    ...actual,
    get POSTHOG_KEY() {
      return mockEnv.POSTHOG_KEY;
    },
  };
});

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {...actual, readAnalyticsConsent: vi.fn(actual.readAnalyticsConsent)};
});

// DS 14.1: the section is a hook returning ProfilePage's
// feedbackPreferenceSection data prop; the DS view owns rendering, so
// the tests pin the host logic — the consent state machine (#256:
// enabling always re-presents the prompt; declining/withdrawing forces
// the shortcut off) as view-model values. The wrapper's
// FeedbackPreferenceProvider starts with the shortcut disabled.
const renderSection = () => {
  const {Wrapper} = createWrapper({withAuth: false});
  return renderHook(() => useProfileFeedbackPreferenceProps(), {
    wrapper: Wrapper,
  });
};

describe('useProfileFeedbackPreferenceProps', () => {
  beforeEach(() => {
    mockEnv.POSTHOG_KEY = 'phc_test';
    vi.mocked(readAnalyticsConsent).mockReturnValue('accepted');
  });

  test('initial props reflect accepted consent', () => {
    const {result} = renderSection();

    expect(result.current.consent).toBe(true);
    expect(result.current.consentStatusText).toBe(
      'Analytics consent: Accepted',
    );
    expect(result.current.onWithdrawConsent).toBeDefined();
    expect(result.current.shortcutEnabled).toBe(false);
    expect(result.current.shortcutUnavailable).toBe(false);
    expect(result.current.consentPromptOpen).toBe(false);
    expect(result.current.error).toBeNull();
  });

  test('initial props reflect declined consent', () => {
    vi.mocked(readAnalyticsConsent).mockReturnValue('declined');
    const {result} = renderSection();

    expect(result.current.consent).toBe(false);
    expect(result.current.consentStatusText).toBe(
      'Analytics consent: Declined',
    );
    expect(result.current.onWithdrawConsent).toBeDefined();
  });

  test('initial props reflect unset consent', () => {
    vi.mocked(readAnalyticsConsent).mockReturnValue(null);
    const {result} = renderSection();

    expect(result.current.consent).toBeNull();
    expect(result.current.consentStatusText).toBe('Analytics consent: Not set');
    expect(result.current.onWithdrawConsent).toBeUndefined();
  });

  test('enabling the shortcut re-presents the consent prompt even when consent was already accepted', () => {
    const {result} = renderSection();

    act(() => {
      result.current.onShortcutEnabledChange(true);
    });

    expect(result.current.shortcutEnabled).toBe(true);
    expect(result.current.consentPromptOpen).toBe(true);
  });

  test('declining the prompt forces the shortcut off and shows an error', () => {
    vi.mocked(readAnalyticsConsent).mockReturnValue('declined');
    const {result} = renderSection();

    act(() => {
      result.current.onShortcutEnabledChange(true);
    });
    expect(result.current.shortcutEnabled).toBe(true);
    expect(result.current.consentPromptOpen).toBe(true);

    act(() => {
      result.current.onDeclineConsent?.();
    });

    expect(result.current.shortcutEnabled).toBe(false);
    expect(result.current.consentPromptOpen).toBe(false);
    expect(result.current.error).toBe(
      'The feedback shortcut needs analytics consent to send feedback, so it has been turned off.',
    );
    expect(result.current.consent).toBe(false);
    expect(result.current.consentStatusText).toBe(
      'Analytics consent: Declined',
    );
  });

  test('accepting consent writes the accepted state and closes the prompt', () => {
    vi.mocked(readAnalyticsConsent).mockReturnValue(null);
    const {result} = renderSection();

    act(() => {
      result.current.onShortcutEnabledChange(true);
    });
    act(() => {
      result.current.onAcceptConsent?.();
    });

    expect(result.current.consent).toBe(true);
    expect(result.current.consentStatusText).toBe(
      'Analytics consent: Accepted',
    );
    expect(result.current.consentPromptOpen).toBe(false);
    expect(result.current.shortcutEnabled).toBe(true);
    expect(result.current.error).toBeNull();
  });

  test('marks the shortcut unavailable when analytics is not configured', () => {
    mockEnv.POSTHOG_KEY = '';
    const {result} = renderSection();

    expect(result.current.shortcutUnavailable).toBe(true);
    expect(result.current.unavailableHint).toBe(
      'Feedback is unavailable because analytics is not configured in this environment.',
    );
  });
});
