import {useAuth} from '@eciperay/client';

import {AppShell} from '../components/AppShell.js';

import {HomePage} from './HomePage.js';
import {MarketingLandingPage} from './MarketingLandingPage.js';

export const HomeEntry = () => {
  const {session, isLoading} = useAuth();

  // #667: while auth resolves, render nothing — neither landing variant
  // can be chosen until the session settles, and there is no DS page
  // here to carry a `loading` prop; the retired spinner gate is gone.
  if (isLoading) {
    return null;
  }

  if (session) {
    return (
      <AppShell>
        <HomePage />
      </AppShell>
    );
  }

  // Signed-out visitors get the marketing landing inside the one
  // AppShell too (#620): the DS AppShellPage chrome (brand mark,
  // public nav, Sign in action, shared footer) replaces the retired
  // host PublicHeader — there is no host-owned header component.
  return (
    <AppShell>
      <MarketingLandingPage />
    </AppShell>
  );
};
