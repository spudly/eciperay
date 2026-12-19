import {
  ANDROID_PLAY_STORE_URL,
  IOS_APP_STORE_URL,
  MOBILE_WEB_INSTALL_BANNER_MESSAGE,
  identifyAnalyticsUser,
  readAnalyticsConsent,
  shouldShowMobileAppInstallPrompt,
  subscribeAnalyticsConsent,
  useAuth,
  writeAnalyticsConsent,
  writeMobileAppInstallDismissal,
  type AppShellPageConsentBanner,
  type AppShellPageInstallBanner,
} from '@eciperay/client';
import {useEffect, useState} from 'react';

import {analytics, disablePostHog, enablePostHog} from '../lib/analytics.js';
import {POSTHOG_KEY} from '../lib/env.js';

const shouldPromptForConsent = () =>
  POSTHOG_KEY.length > 0 && readAnalyticsConsent() === null;

// DS 14.1 (#665, DS #879): AppShellPage renders ConsentBannerView /
// InstallBannerView itself from these data props, so the host keeps
// only the banner state — the analytics-consent stored preference
// and its PostHog side effects, and the install prompt's
// availability/dismissal — and passes data + callbacks across. This
// hook carries that state machine unchanged from the deleted local
// AnalyticsConsentBanner / MobileAppInstallBanner components.
export const useShellBannerProps = (): {
  consentBanner: AppShellPageConsentBanner | null;
  installBanner: AppShellPageInstallBanner | null;
} => {
  const {session} = useAuth();
  // Both banners key off browser-only stored state (localStorage),
  // which does not exist during a server render — and a stored value
  // read in a useState initializer would also disagree with the
  // server's render at hydration. First render is always banner-free
  // (server and client agree); the stored state applies on mount.
  const [consentVisible, setConsentVisible] = useState(false);
  const [installVisible, setInstallVisible] = useState(false);

  useEffect(() => {
    setConsentVisible(shouldPromptForConsent());
    setInstallVisible(shouldShowMobileAppInstallPrompt());
  }, []);

  // A withdraw/reset from another surface (Profile, the consent
  // preferences page) returns this browser to undecided in the same
  // session: re-present the banner without waiting for a reload (#408).
  // An accept/decline elsewhere hides a banner still showing here.
  useEffect(
    () =>
      subscribeAnalyticsConsent(() => {
        setConsentVisible(shouldPromptForConsent());
      }),
    [],
  );

  const accept = () => {
    writeAnalyticsConsent('accepted');
    enablePostHog();
    if (session) {
      identifyAnalyticsUser(analytics, session);
    }
    setConsentVisible(false);
  };

  const decline = () => {
    writeAnalyticsConsent('declined');
    disablePostHog();
    setConsentVisible(false);
  };

  const dismissInstall = () => {
    writeMobileAppInstallDismissal();
    setInstallVisible(false);
  };

  return {
    consentBanner: consentVisible
      ? {
          messageBeforeLink:
            'We use cookies and product analytics to improve Eciperay. See our',
          linkLabel: 'Privacy Policy',
          linkHref: '/privacy',
          messageAfterLink: ' for details.',
          onAccept: accept,
          onDecline: decline,
        }
      : null,
    installBanner: installVisible
      ? {
          message: MOBILE_WEB_INSTALL_BANNER_MESSAGE,
          links: [
            {label: 'App Store', href: IOS_APP_STORE_URL},
            {label: 'Google Play', href: ANDROID_PLAY_STORE_URL},
          ],
          onDismiss: dismissInstall,
          // The retired local banner's dismiss accessible name; the
          // DS view's voice default differs, so it crosses as data.
          dismissAriaLabel: 'Dismiss mobile app install prompt',
        }
      : null,
  };
};
