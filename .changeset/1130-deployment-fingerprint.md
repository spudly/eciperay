---
"@eciperay/server": patch
---

Server PostHog events now carry the deployment's identity (#1130): every event — including autocaptured exceptions from the Express error handler — is stamped with `fly_app_name` (the Fly app serving the request: production, the persistent preview, a per-PR review app, or a staging slot) and `github_sha` (the build baked into the image). All Fly environments share one PostHog project and server events previously recorded no host, app, or build, so the Dec 2026 `column r.status does not exist` hits from a stale pre-#641 deployment could not be attributed; the next hit from any stale deployment now names its app and build exactly.
