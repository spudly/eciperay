import {Outlet} from 'react-router-dom';

// The root layout above every route. The consent and install
// banners are no longer mounted here (#665, DS #879): the DS
// AppShellPage renders them from data props inside the shell
// every in-shell route composes through (see AppShell). The
// feedback bubble left with them in the @spudly/ui 17 adoption
// (#891, DS #1046): AppShellPage renders it from its
// `feedbackBubble` prop, which the AppShell host supplies through
// useFeedbackBubbleProps.
export const RootLayout = () => <Outlet />;
