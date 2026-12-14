import type {FC} from 'react';
import {
  ImportUrlPage as ImportUrlPageView,
  type ImportUrlPageProps,
} from '@spudly/ui';

export type {ImportUrlPageProps} from '@spudly/ui';

/**
 * ImportUrlPage (#1005, DS #1137 migration): the import-from-URL view —
 * "Import from URL" title, controlled URL field (value/edits cross as props,
 * host reads URL at submit), host error alert, and Import action (disabled on
 * blank URL, loading label in flight; Enter submits like the button). This is
 * the page's ONLY host module, in @eciperay/client, so web's wrapper and
 * native's ImportUrlScreen both render it from there; it delegates to the DS view, props through, types re-exported.
 */
export const ImportUrlPage: FC<ImportUrlPageProps> = (props) => {
  return <ImportUrlPageView {...props} />;
};
