import {useAuth} from '@eciperay/client';

import {AppShell} from '../components/AppShell.js';

import {UnifiedLandingPage} from './UnifiedLandingPage.js';

// The `/` entry (#832): ONE unified landing page for both auth
// states — this entry picks only the variant; the guest lead
// (hero + sign-in CTA) and the personalized signed-in lead
// (today's meal plan + recent recipes) are the two leads of the
// DS UnifiedLandingPage, over the shared public recipe rail and
// feature showcases. Both variants render inside the one
// AppShell (#620), whose DS AppShellPage chrome supplies the
// header, the shared BigFooter, and the banners.
export const HomeEntry = () => {
  const {session, isLoading} = useAuth();

  // #667: while auth resolves, render nothing — neither landing
  // variant can be chosen until the session settles.
  if (isLoading) {
    return null;
  }

  return (
    <AppShell>
      <UnifiedLandingPage variant={session ? 'signed-in' : 'guest'} />
    </AppShell>
  );
};
