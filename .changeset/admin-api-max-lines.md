---
"@eciperay/client": patch
---

Split `createAdminApi` in `packages/client/src/adminApi.ts` into two composed internal factories (`createAdminQueueApi` and `createAdminRecipeApi`, following the `createAiApi.ts` pattern) so no function exceeds the `max-lines-per-function` limit of 30. No behavior change: every endpoint path, method, and body is identical.
