import type {FC} from 'react';
import {FeedbackPage as FeedbackPageView} from '@spudly/ui/pages';
import type {FeedbackPageProps} from '@spudly/ui/pages';

export type {FeedbackPageProps} from '@spudly/ui/pages';

/**
 * FeedbackPage (#1000, DS #1137 migration): the feedback view — the fully
 * controlled feedback form (message, reply email, bug-report marker) with
 * its error alert, submit/cancel actions, and submitted thanks state. This
 * is the page's ONLY host module, in @eciperay/client (#1033), so web's and
 * native's FeedbackForm render it from there. It delegates to the
 * DS-exported view, passing every prop through and re-exporting
 * `FeedbackPageProps`; analytics, prefill, focus, and validation stay host-side.
 */
export const FeedbackPage: FC<FeedbackPageProps> = (props) => {
  return <FeedbackPageView {...props} />;
};
