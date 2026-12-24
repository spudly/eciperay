import type {FC} from 'react';
import {ImportTextPage as ImportTextPageView} from '@spudly/ui/pages';
import type {ImportTextPageProps} from '@spudly/ui/pages';

export type {ImportTextPageProps} from '@spudly/ui/pages';

/**
 * ImportTextPage (#1004, DS #1137 migration): the import-from-text view —
 * "Import from text" title, hint, paste field (text local until submit,
 * seeded by `initialText`), host error alert, and Import action. This is
 * the page's ONLY host module, in @eciperay/client, so web's wrapper and
 * native's ImportTextScreen both render it from there. It delegates to
 * the DS-exported view, passing every prop through and re-exporting its
 * types.
 */
export const ImportTextPage: FC<ImportTextPageProps> = (props) => {
  return <ImportTextPageView {...props} />;
};
