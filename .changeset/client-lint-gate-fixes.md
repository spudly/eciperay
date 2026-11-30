---
'@eciperay/client': patch
---

Fix the @eciperay/client lint debt surfaced when TypeScript linting was restored (#201): test mocks now return real promises instead of empty async functions, oversized modules are split (voice, recipe SEO/warnings, meal-plan helpers, sharing/comments hooks, auth session lifecycle), and `AuthSessionRejectedError` is now a branded `Error` created by `createAuthSessionRejectedError` (with `isAuthSessionRejectedError` as the check) instead of an exported class.
