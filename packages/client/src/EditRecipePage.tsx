import {EditRecipePage as EditRecipePageView} from '@spudly/ui/pages';
import type {BigFooterData} from '@spudly/ui/pages';
import type {FC, ReactNode} from 'react';

export type EditRecipePageProps = {
  /** The page's content — the composed recipe form this shell frames. */
  children: ReactNode;
  /** The page footer data (#410): one footer object supplied by the host; see BigFooter. */
  footer?: BigFooterData;
};

/**
 * EditRecipePage (#998, DS #1137 migration): the shell half of Eciperay's
 * edit recipe screen — the container and "Edit Recipe" heading around the
 * recipe form, and this page's ONLY host module, in @eciperay/client
 * (#1033), so web's EditRecipePage wrapper and native's EditRecipeScreen
 * render this module. It delegates to the DS-exported view (see
 * AddRecipeMenuPage, #992), passing children and footer through. Native
 * scroll ownership (#547): the DS shell is in "content" mode, so the
 * form's ScrollRegion is the single native scroller.
 */
export const EditRecipePage: FC<EditRecipePageProps> = (props) => {
  return <EditRecipePageView {...props} />;
};
