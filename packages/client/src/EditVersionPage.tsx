import type {FC} from 'react';
import {EditVersionPage as EditVersionPageView} from '@spudly/ui/pages';
import type {EditVersionPageProps} from '@spudly/ui/pages';

export type {EditVersionPageProps} from '@spudly/ui/pages';

/**
 * EditVersionPage (#999, DS #1137 migration): the shell half of Eciperay's
 * edit-draft-version screen — scrolling container, "Edit Draft (vN)" heading,
 * imported-draft banner, and host-composed change summary around the recipe
 * form. This is the page's ONLY host module, in @eciperay/client, so web's
 * wrapper and native's EditVersionScreen both render it from there. It
 * delegates to the DS-exported view, passing every prop (including the
 * not-editable state) and children through and re-exporting its types.
 */
export const EditVersionPage: FC<EditVersionPageProps> = (props) => {
  return <EditVersionPageView {...props} />;
};
