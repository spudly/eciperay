---
"@eciperay/server": patch
---

The auth path's read-first user lookup now survives transient Postgres pooler saturation (#736 recurrence): `upsertUserRecord`'s leading select — the frame in the 2026-12-23 recurrence stack — was the one pool touch on the auth path without the saturation guard, so a saturated session-mode pooler rejected it with `EMAXCONNSESSION` and failed the request outright. The lookup now goes through the same bounded backoff retry as the upsert fallback: saturation errors retry briefly, non-saturation errors propagate immediately, and the original error still propagates once the retries are exhausted.
