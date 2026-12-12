---
"@eciperay/app": patch
"@eciperay/web": patch
---

Admin user deletion host wiring (#1052, tranche 2): both hosts of the design-system AdminUsersPage (design-system #1177, shipped in @spudly/ui v18) now pass its `onDeleteUser` callback — web's AdminUsersHost and the app's AdminUsersScreen wire it to `eciperay.admin.deleteUser(userId)` through a react-query mutation in the existing toggle-mutation pattern, resolving `true`/`false` per the DS page's toast contract and removing the deleted user from the cached `queryKeys.adminUsers()` list on success. The signed-in admin's own row now carries `canDelete: false` alongside `isCurrentUser`, so no delete action renders for it (the server refuses self-delete regardless). The hosts call the endpoint WITHOUT `confirmRealContent`: the DS confirmation (type-the-email + press-and-hold) is a single generic confirmation and cannot express a second, inventory-informed one, so the endpoint's real-content semantics stand — an unflagged account holding real content answers 409, nothing is deleted, and the page shows its delete failure toast instead of the host silently retrying with confirmation.
