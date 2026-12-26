import type {AdminSectionNavData} from '@spudly/ui/pages/shared/AdminSectionNav';

import type {AdminUsersUser} from './AdminUsersPage.js';

/** Sample users for the AdminUsersPage stories (#978). */
export const adminUsersFixture: AdminUsersUser[] = [
  {
    id: 'user-1',
    email: 'stephen@example.com',
    displayName: 'Stephen Sorensen',
    isAdmin: true,
    isQa: true,
    isCurrentUser: true,
  },
  {
    id: 'user-2',
    email: 'melody@example.com',
    displayName: 'Melody Sorensen',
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
