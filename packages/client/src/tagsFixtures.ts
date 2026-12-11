import type {
  AdminSectionNavData,
  BigFooterData,
  TagColorName,
} from '@spudly/ui';

import {TAG_COLOR_NAME_OPTIONS} from './tagColors.js';
import type {TagsPageTag} from './TagsPage.js';

/**
 * Story/test fixtures for the migrated TagsPage (#1021),
 * copied from spudly/design-system `main`
 * (src/pages/shared/fixtures/tagsFixture.ts,
 * adminTagsNavFixture.ts, and eciperayFooterFixture.ts): the
 * tag fixture is tag view-models plus the selectable swatch
 * palette, which crosses as a prop in token names (#207 — the
 * client's TAG_COLOR_NAME_OPTIONS, the canonical
 * `tagColorNames` list); the admin nav carries the host's
 * section destinations in the web host's buildAdminNav shape
 * (all four admin sections, Tags current); and the footer
 * fixture carries the Legal column convention (Privacy, Terms,
 * and "Do Not Sell or Share My Personal Information", #408)
 * as caller data. Hrefs are root-relative story destinations.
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

export const eciperayFooterFixture: BigFooterData = {
  brand: {label: 'Eciperay', href: '/', mark: 'eciperay'},
  columns: [
    {
      title: 'Product',
      links: [
        {label: 'Recipes', href: '/recipes'},
        {label: 'Meal plans', href: '/meal-plans'},
        {label: 'Discover', href: '/discover'},
      ],
    },
    {
      title: 'Company',
      links: [
        {label: 'About', href: '/about'},
        {label: 'Feedback', href: '/feedback'},
      ],
    },
    {
      title: 'Legal',
      links: [
        {label: 'Privacy Policy', href: '/privacy'},
        {label: 'Terms of Service', href: '/terms'},
        {
          label: 'Do Not Sell or Share My Personal Information',
          href: '/do-not-sell-or-share',
        },
      ],
    },
  ],
  storeLinks: [
    {label: 'Download on the App Store', href: '/app-store', store: 'app-store'},
    {label: 'Get it on Google Play', href: '/google-play', store: 'google-play'},
  ],
  socialLinks: [
    {label: 'Eciperay on Facebook', href: '/social/facebook', icon: 'facebook'},
    {label: 'Eciperay on Instagram', href: '/social/instagram', icon: 'instagram'},
    {label: 'Eciperay on Twitter', href: '/social/twitter', icon: 'twitter'},
  ],
};
