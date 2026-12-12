import type {FC} from 'react';
import {
  TagsPage as TagsPageView,
  type TagsPageProps,
} from '@spudly/ui';

export type {
  TagsPageOperationResult,
  TagsPageProps,
  TagsPageTag,
} from '@spudly/ui';

/**
 * TagsPage (#1021, DS #1137 migration): the tag management view and its
 * ONLY host module (Stephen, 2026-12-09) — it lives in @eciperay/client
 * with fixtures, stories, and test beside it; both hosts render this
 * module. Its DS widgets are not package exports, so per the
 * AddRecipeMenuPage (#992) / FeedbackPage (#1000) pattern it delegates
 * to the DS-exported view, passing props straight through, and
 * re-exports the types hosts consume; query/mutations stay host-side.
 */
export const TagsPage: FC<TagsPageProps> = props => {
  return <TagsPageView {...props} />;
};
