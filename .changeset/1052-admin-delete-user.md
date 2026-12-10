---
"@eciperay/client": patch
"@eciperay/server": patch
"@eciperay/types": patch
---

Admin user deletion (#1052, tranche 1): new admin-only `DELETE /admin/users/:userId` endpoint behind `requireAuth` + `requireAdmin`. The endpoint loads the target, refuses self-deletion and deletion of another admin (the admin role must be removed first) with 400, and inventories the target's owned data (recipes, meals, meal plans, share grants given/received, family grants given/received). An account that is not flagged `is_internal_test` and owns content is flagged as holding real content: without `{confirmRealContent: true}` in the request body it returns 409 with the full inventory and deletes nothing; with confirmation (or for QA-flagged/empty accounts) it deletes the `users` row — cascading all owned data — then removes the Supabase auth identity via `deleteAuthUser(target supabase_uid)`, returning 502 if the auth delete fails, and emits a `serverLog` audit event on success (warn on the 409 path). `@eciperay/types` adds `AdminUserOwnedData` and `AdminUserDeleteResult`; `@eciperay/client` adds `deleteUser(userId, {confirmRealContent?})` to `createAdminUsersApi`. Host wiring of the design-system delete UI is a later tranche, gated on the @spudly/ui release containing design-system#1177.
