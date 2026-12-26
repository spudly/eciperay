import type {AdminSectionNavData} from '@spudly/ui/pages/shared/AdminSectionNav';

/**
 * The admin section navigation data every admin page passes to its
 * DS page (#842): the host owns the destinations, the DS owns the
 * composition (design-system #1018). `current` is the section the
 * rendering page belongs to. All four admin pages — the landing
 * page, Tags, Users, and Data Quality — share the same items so
 * the tab navigation looks and behaves identically on each (#943,
 * Users added in #978).
 */
export const buildAdminNav = (
  current: 'admin' | 'tags' | 'users' | 'data-quality',
): AdminSectionNavData => ({
  items: [
    {value: 'admin', label: 'Admin', href: '/admin'},
    {value: 'tags', label: 'Tags', href: '/tags'},
    {value: 'users', label: 'Users', href: '/admin/users'},
    {value: 'data-quality', label: 'Data Quality', href: '/admin/data-quality'},
  ],
  current,
});
