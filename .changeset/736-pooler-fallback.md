---
'@eciperay/server': patch
---

Fix authenticated requests failing when the Postgres session-mode pooler is exhausted (#736): when the auth-time user upsert is rejected with `EMAXCONNSESSION`, `upsertUserRecord` now falls back to a single lightweight lookup by `supabase_uid` and returns the existing user row when one exists, so returning users are not errored by momentary pooler saturation. Genuine first logins with no existing row still surface the original pooler error rather than silently skipping user creation.
