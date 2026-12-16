import {useLingui} from '@lingui/react';
import {AdminPage as AdminPageView} from '@eciperay/client';

import {buildAdminNav} from './adminNav.js';

/**
 * Admin section landing page (#842): the top-nav Admin link lands
 * here, and the page links on to each admin section. It sits behind
 * AdminGuard like every admin route, so only admins ever render it.
 *
 * The page composition is the design system's (#943, design-system
 * #1111): the host supplies only the section data (label, href,
 * description) and the admin nav, and the DS AdminPage renders the
 * sections as link cards under the same AdminSectionNav tab
 * navigation the Tags and Data Quality pages carry — no raw host
 * markup, so the entries are visibly links at rest.
 */
export const AdminPage = () => {
  const {i18n} = useLingui();

  return (
    <AdminPageView
      adminNav={buildAdminNav('admin')}
      sections={[
        {
          label: i18n._({id: 'admin.tagsLabel', message: 'Tags'}),
          description: i18n._({
            id: 'admin.tagsDescription',
            message: 'Manage the tags recipes are organized with.',
          }),
          href: '/tags',
        },
        {
          label: i18n._({id: 'admin.usersLabel', message: 'Users'}),
          description: i18n._({
            id: 'admin.usersDescription',
            message: 'Grant or remove the Admin and QA roles on accounts.',
          }),
          href: '/admin/users',
        },
        {
          label: i18n._({
            id: 'admin.dataQualityLabel',
            message: 'Data Quality',
          }),
          description: i18n._({
            id: 'admin.dataQualityDescription',
            message:
              'Work the queue of recipes with missing data or warnings.',
          }),
          href: '/admin/data-quality',
        },
      ]}
    />
  );
};
