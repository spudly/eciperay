import {buildAuthenticatedPageHead} from '@eciperay/client';
import {useMemo} from 'react';

import {PageHead} from './PageHead.js';

type AuthenticatedPageHeadProps = {
  /**
   * The page's own title, when the page renders outside the app
   * shell (#984 R1: the auth pages, the pay page, and the route
   * error page sit outside the shell, so nothing else supplies
   * their head). Omitted by the shell itself, which carries the
   * generic authenticated title for every in-shell page.
   */
  pageTitle?: string;
};

// Head for the authenticated app shell (#414): title + noindex only,
// no social cards — applied once by the shell for every signed-in page.
export const AuthenticatedPageHead = ({
  pageTitle,
}: AuthenticatedPageHeadProps) => {
  const config = useMemo(
    () => buildAuthenticatedPageHead(pageTitle),
    [pageTitle],
  );
  return <PageHead config={config} />;
};
