import type {FC} from 'react';
import {LegalDocumentPage as LegalDocumentPageView} from '@spudly/ui/pages';
import type {LegalDocumentPageProps} from '@spudly/ui/pages';

// Every DS page type is re-exported here so the host modules
// that consume them — the page's dedicated test, the story
// fixtures, and the stories — take them from @eciperay/client
// instead of @spudly/ui directly.
export type {LegalDocumentBlock, LegalDocumentLink, LegalDocumentPageProps, LegalDocumentSection, LegalDocumentSpan} from '@spudly/ui/pages';

/**
 * LegalDocumentPage (#1007, DS #1137 migration): one parameterized page serves both the
 * privacy policy and terms of service, driven by content props — title, pre-formatted
 * last-updated date, and sections of paragraph/bullet blocks from text/strong/code/link
 * spans, inside the full public frame (brand wordmark, sign-in link, host legal footer).
 * Its ONLY host module (Stephen, 2026-12-09) in @eciperay/client (#1033), with fixtures,
 * stories, and test beside it; web's PrivacyPolicyPage and TermsOfServicePage both render
 * it. Per AddRecipeMenuPage (#992) / FeedbackPage (#1000), its DS widgets are not package
 * exports, so it delegates to the DS-exported view, passing props through and re-exporting types.
 */
export const LegalDocumentPage: FC<LegalDocumentPageProps> = props => {
  return <LegalDocumentPageView {...props} />;
};
