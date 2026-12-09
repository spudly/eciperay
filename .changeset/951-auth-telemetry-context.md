---
"@eciperay/server": patch
---

Add privacy-safe request context to the `missing_token` auth-rejection telemetry (#951): the log line now carries the route (path template, or the query-stripped path), method, truncated user-agent, origin, the Authorization header shape (`absent` / `non_bearer` / `bearer_empty` / `bearer_present`, via the new `authHeaderShape` helper), and whether a session cookie was present (cookie name matched only, via the new `hasSessionCookie` helper). No token or cookie value is ever logged, and the Supabase-error rejection branches are unchanged.
