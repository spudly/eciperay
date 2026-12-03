---
"@eciperay/client": patch
"@eciperay/server": patch
---

Instrument the session token-rejection path with privacy-safe telemetry (#805 step 1): the server auth lookup now logs the classified rejection reason (session_missing vs a plain Supabase 401/403, plus the Supabase error name/status/code — never the token) to the PostHog log pipeline, and the client session lifecycle logs the classified reason (invalid/expired vs missing authorization, with the API status/code) via analytics before the token-rejection sign-out, so the next post-deploy sign-out names why the session was rejected.
