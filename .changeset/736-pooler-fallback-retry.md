---
"@eciperay/server": patch
---

Retry the pool-saturation fallback lookup in `upsertUserRecord` with bounded backoff (#736 recurrence): the fallback select goes through the same saturated session-mode pool as the upsert it rescues, so a single unguarded select threw the same `EMAXCONNSESSION` / connection-timeout error uncaught and the request failed as if no fallback existed. The select now retries up to three times (100 ms, 300 ms, 900 ms) when it hits pool saturation itself; if every attempt is saturated, or a retried select finds no row (genuine first login), the original upsert error propagates, and a non-saturation select error propagates immediately unretried.
