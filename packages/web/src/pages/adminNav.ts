import type {AdminSectionNavData} from '@spudly/ui';

/**
 * The admin section navigation data both admin pages pass to their DS
 * page (#842): the host owns the destinations, the DS owns the
 * composition (design-system #1018). `current` is the section the
 * rendering page belongs to.
 */
export const buildAdminNav = (
  current: 'tags' | 'data-quality',
): AdminSectionNavData => ({
  items: [
    {value: 'tags', label: 'Tags', href: '/tags'},
    {value: 'data-quality', label: 'Data Quality', href: '/admin/data-quality'},
  ],
  current,
});
