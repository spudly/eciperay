import {buildPublicPageHead} from '@eciperay/client';

import {useDocumentOrigin} from '../lib/documentOrigin.js';

import {PageHead} from './PageHead.js';

type StaticPageHeadProps = {path: string};

// Head for a static public page, from the shared head config (#414).
// The origin comes from useDocumentOrigin: the request's origin on
// the server, the document's own origin in the browser (#984) —
// never a render-time window read, which crashed these pages in Node.
export const StaticPageHead = ({path}: StaticPageHeadProps) => {
  const origin = useDocumentOrigin();
  const config = buildPublicPageHead(origin, path);
  return config ? <PageHead config={config} /> : null;
};
