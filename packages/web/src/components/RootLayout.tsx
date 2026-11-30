import {Outlet} from 'react-router-dom';

import {FeedbackBubble} from './FeedbackBubble.js';

// The root layout above every route. The consent and install
// banners are no longer mounted here (#665, DS #879): the DS
// AppShellPage renders them from data props inside the shell
// every in-shell route composes through (see AppShell).
export const RootLayout = () => (
  <>
    <Outlet />
    <FeedbackBubble />
  </>
);
