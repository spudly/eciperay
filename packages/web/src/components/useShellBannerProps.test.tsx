import {clearAnalyticsConsent} from '@eciperay/client';
import {act, renderHook} from '@testing-library/react';
import {vi} from 'vitest';

import {createWrapper, settleAsyncUpdates} from '../test/testUtils.js';

import {useShellBannerProps} from './useShellBannerProps.js';

const {mockEnablePostHog, mockDisablePostHog, mockIdentify} = vi.hoisted(
  () => ({
    mockEnablePostHog: vi.fn(),
    mockDisablePostHog: vi.fn(),
    mockIdentify: vi.fn(),
  }),
);

vi.mock('../lib/analytics.js', () => ({
  analytics: {identifyUser: mockIdentify},
  enablePostHog: () => mockEnablePostHog(),
  disablePostHog: () => mockDisablePostHog(),
}));

// The two mocked surfaces the old banner component tests differed on:
// the POSTHOG_KEY env value (the former no-PostHog suite) and the
// install prompt's availability/dismissal record in @eciperay/client.
const posthogKeyState = vi.hoisted(() => ({value: 'phc_test'}));
const mockShouldShowInstall = vi.hoisted(() => vi.fn());
const mockWriteDismissal = vi.hoisted(() => vi.fn());

vi.mock('../lib/env.js', async importOriginal => {
  const actual = await importOriginal<typeof import('../lib/env.js')>();
  return {
    ...actual,
    get POSTHOG_KEY() {
      return posthogKeyState.value;
    },
    POSTHOG_HOST: 'https://us.i.posthog.com',
  };
});

vi.mock('@eciperay/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@eciperay/client')>();
  return {
    ...actual,
    shouldShowMobileAppInstallPrompt: () => mockShouldShowInstall(),
    writeMobileAppInstallDismissal: () => mockWriteDismissal(),
  };
});

// DS 14.1 (#665): the banners are DS-rendered from the AppShellPage
// data props, so the tests pin the host logic as view-model values —
// presence is visibility, and the callbacks carry the persistence and
// PostHog side effects the deleted local components owned.
const renderBanners = (withAuth = false) => {
  const {Wrapper} = createWrapper({withAuth});
  return renderHook(() => useShellBannerProps(), {wrapper: Wrapper});
};

describe('useShellBannerProps consent banner', () => {
  beforeEach(() => {
    posthogKeyState.value = 'phc_test';
    mockShouldShowInstall.mockReturnValue(false);
    localStorage.clear();
    mockEnablePostHog.mockClear();
    mockDisablePostHog.mockClear();
    mockIdentify.mockClear();
  });

  test('offers the consent copy and privacy link while undecided', () => {
    const {result} = renderBanners();

    expect(result.current.consentBanner).toMatchObject({
      messageBeforeLink:
        'We use cookies and product analytics to improve Eciperay. See our',
      linkLabel: 'Privacy Policy',
      linkHref: '/privacy',
      messageAfterLink: ' for details.',
    });
  });

  test('accept persists the choice, enables PostHog, and hides the banner', async () => {
    const {result} = renderBanners(true);
    // The real AuthProvider settles its initial session load
    // asynchronously; flush it inside act so its state update does
    // not land mid-test (the setup fails tests on console.error).
    await settleAsyncUpdates();

    act(() => {
      result.current.consentBanner?.onAccept();
    });

    expect(mockEnablePostHog).toHaveBeenCalled();
    expect(localStorage.getItem('eciperay.analyticsConsent')).toBe('accepted');
    expect(result.current.consentBanner).toBeNull();
  });

  test('decline persists the choice, disables PostHog, and hides the banner', () => {
    const {result} = renderBanners();

    act(() => {
      result.current.consentBanner?.onDecline();
    });

    expect(mockEnablePostHog).not.toHaveBeenCalled();
    expect(mockDisablePostHog).toHaveBeenCalled();
    expect(localStorage.getItem('eciperay.analyticsConsent')).toBe('declined');
    expect(result.current.consentBanner).toBeNull();
  });

  test('stays hidden when consent was already stored', () => {
    localStorage.setItem('eciperay.analyticsConsent', 'accepted');
    const {result} = renderBanners();

    expect(result.current.consentBanner).toBeNull();
  });

  test('re-presents after consent is withdrawn on another surface', () => {
    localStorage.setItem('eciperay.analyticsConsent', 'accepted');
    const {result} = renderBanners();
    expect(result.current.consentBanner).toBeNull();

    act(() => {
      clearAnalyticsConsent();
    });

    expect(result.current.consentBanner).not.toBeNull();
  });

  test('does not offer the banner when analytics is not configured', () => {
    posthogKeyState.value = '';
    const {result} = renderBanners();

    expect(result.current.consentBanner).toBeNull();
  });
});

describe('useShellBannerProps install banner', () => {
  beforeEach(() => {
    posthogKeyState.value = 'phc_test';
    localStorage.clear();
    mockShouldShowInstall.mockReset();
    mockWriteDismissal.mockReset();
  });

  test('offers the message and store links when the prompt should show', () => {
    mockShouldShowInstall.mockReturnValue(true);
    const {result} = renderBanners();

    expect(result.current.installBanner).toMatchObject({
      message: 'Get the Eciperay app for a better experience on your phone.',
      dismissAriaLabel: 'Dismiss mobile app install prompt',
    });
    expect(result.current.installBanner?.links).toEqual([
      {label: 'App Store', href: expect.stringContaining('apps.apple.com')},
      {
        label: 'Google Play',
        href: expect.stringContaining('play.google.com'),
      },
    ]);
  });

  test('dismiss stores the preference locally and hides the banner', () => {
    mockShouldShowInstall.mockReturnValue(true);
    const {result} = renderBanners();

    act(() => {
      result.current.installBanner?.onDismiss();
    });

    expect(mockWriteDismissal).toHaveBeenCalled();
    expect(result.current.installBanner).toBeNull();
  });

  test('stays hidden when the prompt should not show', () => {
    mockShouldShowInstall.mockReturnValue(false);
    const {result} = renderBanners();

    expect(result.current.installBanner).toBeNull();
  });
});
