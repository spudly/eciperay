---
"@eciperay/app": patch
"@eciperay/client": patch
"@eciperay/server": patch
"@eciperay/types": patch
"@eciperay/web": patch
---

Admin user management (#978): new admin-only server endpoints under `packages/server/src/routes/admin/` — `GET /admin/users` lists users (email, display name, `is_admin`, `is_internal_test`) with search by email/display name and pagination, and `POST /admin/users/:userId/admin` / `POST /admin/users/:userId/internal-test` set or unset exactly one role flag each. The server refuses an admin removing their own admin role (self-lockout, rejected before any update). The DS `AdminUsersPage` (design-system #1136, @spudly/ui 17.2.0) is hosted in @eciperay/client and wired on web at `/admin/users` (a Users entry in `buildAdminNav` alongside Tags and Data Quality, plus a Users card on the admin landing page) and in the app as an admin-only Profile-stack screen; both hosts supply the list from the new endpoint, mark the signed-in admin's own row so their Admin toggle renders disabled, and perform role changes through the endpoints with the page's spinner/toast pattern, patching the cached list on success only.
