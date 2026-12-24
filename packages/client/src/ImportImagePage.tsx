import type {FC} from 'react';
import {ImportImagePage as ImportImagePageView} from '@spudly/ui/pages';
import type {ImportImagePageProps} from '@spudly/ui/pages';

export type {ImportImagePageProps} from '@spudly/ui/pages';

/**
 * ImportImagePage (#1002, DS #1137 migration): the import-from-image view —
 * the "Import from Image" title, the two bare pick intents (camera and
 * photo library), the loading skeleton, the host error alert, and the
 * duplicate-override "Import anyway" action. This is the page's ONLY host
 * module, in @eciperay/client, so web's wrapper and native's
 * ImportImageScreen render it from there (picker, import mutation,
 * duplicate detection, and navigation stay host-side). It delegates to
 * the DS-exported view, passing every prop through, re-exporting its types.
 */
export const ImportImagePage: FC<ImportImagePageProps> = (props) => {
  return <ImportImagePageView {...props} />;
};
