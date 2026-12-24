import type {FC} from 'react';
import {ImportReviewPage as ImportReviewPageView} from '@spudly/ui/pages';
import type {ImportReviewPageProps} from '@spudly/ui/pages';

export type {ImportReviewPageProps, ImportReviewProvenanceOption} from '@spudly/ui/pages';

/**
 * ImportReviewPage (#1003, DS #1137 migration): the import review step —
 * "Review Import" heading/hint naming the imported recipe's version, optional
 * hero image, parsed recipe preview, optional provenance selection (free-text
 * value only for a type requiring one), host error alert, and "Looks good" /
 * "Make edits" intents. This is the page's ONLY host module, in
 * @eciperay/client, so web's wrapper and native's ImportReviewScreen both
 * render it from there; it delegates to the DS view, props through, types re-exported.
 */
export const ImportReviewPage: FC<ImportReviewPageProps> = (props) => {
  return <ImportReviewPageView {...props} />;
};
