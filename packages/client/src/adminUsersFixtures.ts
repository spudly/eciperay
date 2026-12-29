import type {AdminSectionNavData} from '@spudly/ui/pages/shared/AdminSectionNav';

import type {AdminUsersUser} from './AdminUsersPage.js';

/** Sample users for the AdminUsersPage stories (#978). */
export const adminUsersFixture: AdminUsersUser[] = [
  {
    id: 'user-1',
    email: 'alex@example.com',
    displayName: 'Alex Morgan',
    isAdmin: true,
    isQa: true,
    isCurrentUser: true,
  },
  {
    id: 'user-2',
    email: 'jamie@example.com',
    displayName: 'Jamie Lee',
    isAdmin: false,
    isQa: true,
  },
  {
    id: 'user-3',
    email: 'baker@example.com',
    displayName: null,
    isAdmin: false,
    isQa: false,
  },
];

/** The admin section nav as the web host composes it (#978). */
export const adminUsersNavFixture: AdminSectionNavData = {
  items: [
    {value: 'admin', label: 'Admin', href: '/admin'},
    {value: 'tags', label: 'Tags', href: '/tags'},
    {value: 'users', label: 'Users', href: '/admin/users'},
    {value: 'data-quality', label: 'Data Quality', href: '/admin/data-quality'},
  ],
  current: 'users',
};
