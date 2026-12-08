---
"@eciperay/web": patch
---

Fix client-side PostHog log lines never reaching PostHog Logs (#944): the deferred web analytics adapter starts on a noop adapter until consent enables PostHog, and log lines emitted before enable — including the startup auth diagnostics from #885 (`auth.session_restore_failed`) — were silently dropped. The switchable adapter now buffers log lines (bounded) and replays them when the real PostHog adapter activates, and enabling PostHog emits one `client.posthog_logs_ready` line per session so the client Logs pipeline is continuously verifiable in PostHog Logs.
