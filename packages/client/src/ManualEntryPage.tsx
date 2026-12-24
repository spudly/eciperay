import {ManualEntryPage as ManualEntryPageView} from '@spudly/ui/pages';
import type {BigFooterData} from '@spudly/ui/pages';
import type {FC, ReactNode} from 'react';

export type ManualEntryPageProps = {
  /** The page's content — the composed recipe form this shell frames. */
  children: ReactNode;
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
};

/**
 * ManualEntryPage (#1008, DS #1137): shell half of manual recipe creation — container and
 * "Manual Entry" heading (voice, #539) around the form. Its ONLY host module (Stephen,
 * 2026-12-09) in @eciperay/client (#1033), fixtures/stories/test beside it; web + native
 * render it. Host-side: create mutation, image upload, navigation. Per EditRecipePage
 * (#998), DS widgets aren't package exports, so it delegates to the DS view, passing
 * children/footer through, re-exporting types. Scroll (#547): shell is "content" mode,
 * no ScrollView; the form's ScrollRegion is the single native scroller.
 */
export const ManualEntryPage: FC<ManualEntryPageProps> = props => {
  return <ManualEntryPageView {...props} />;
};
