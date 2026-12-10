import type {AdminSectionNavData} from '@spudly/ui';

/**
 * The admin section navigation data every admin page passes to its
 * DS page (#842): the host owns the destinations, the DS owns the
 * composition (design-system #1018). `current` is the section the
 * rendering page belongs to. All three admin pages — the landing
 * page, Tags, and Data Quality — share the same items so the tab
 * navigation looks and behaves identically on each (#943).
 */
export const buildAdminNav = (
  current: 'admin' | 'tags' | 'data-quality',
): AdminSectionNavData => ({
  items: [
    {value: 'admin', label: 'Admin', href: '/admin'},
    {value: 'tags', label: 'Tags', href: '/tags'},
    {value: 'data-quality', label: 'Data Quality', href: '/admin/data-quality'},
  ],
  current,
});
