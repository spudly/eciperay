---
"@eciperay/server": patch
---

Carry `GITHUB_SHA` into the Docker runner stage so the runtime process can stamp `github_sha` on server PostHog events (#1394). The build-arg was previously declared only in the build stage, and Docker stages do not inherit ENV, so the #1130 deployment attribution never fired in deployed apps. A new guard test fails if the runner stage loses the ARG/ENV.
