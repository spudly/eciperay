import type {AdminSectionNavData} from '@spudly/ui/pages/shared/AdminSectionNav';
import type {TagColorName} from '@spudly/ui/themes/tagColors';

import {TAG_COLOR_NAME_OPTIONS} from './tagColors.js';
import type {TagsPageTag} from './TagsPage.js';

/**
 * Story/test fixtures for the migrated TagsPage (#1021), copied from
 * design-system `main`: the tag fixture is tag view-models plus the
 * selectable swatch palette, which crosses as a prop in token names
 * (#207 — TAG_COLOR_NAME_OPTIONS, the canonical `tagColorNames`);
 * the admin nav carries the host's section destinations in the web
 * host's buildAdminNav shape (all admin sections, Tags current); and
 * the footer carries the Legal column convention (Privacy, Terms,
 * and "Do Not Sell or Share My Personal Information", #408) as caller data.
 */
export const tagsFixture: {tags: TagsPageTag[]; colorOptions: TagColorName[]} =
  {
    tags: [
      {id: 'tag-1', name: 'Weeknight', color: 'green'},
      {id: 'tag-2', name: 'Comfort food', color: 'orange'},
      {id: 'tag-3', name: 'Freezer-friendly', color: 'blue'},
    ],
    colorOptions: [...TAG_COLOR_NAME_OPTIONS],
  };

export const adminTagsNavFixture: AdminSectionNavData = {
  items: [
    {value: 'admin', label: 'Admin', href: '/admin'},
    {value: 'tags', label: 'Tags', href: '/tags'},
    {value: 'users', label: 'Users', href: '/admin/users'},
    {value: 'data-quality', label: 'Data Quality', href: '/admin/data-quality'},
  ],
  current: 'tags',
};

export {eciperayFooterFixture} from './eciperayFooterFixture.js';
