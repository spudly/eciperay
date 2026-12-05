---
"@eciperay/server": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Add production verification (#838): a post-deploy smoke suite runs after each production release (the Release workflow now calls prod-smoke.yml — a Playwright suite against www.eciperay.com covering the signed-in GET /recipes full-document contract from #793 and a search sanity query, plus an Android release-build sign-in + data-load Maestro smoke for the #822 failure class), with failures filing/commenting a prod-smoke bug instead of passing silently. Handled failures are now counted: auto recipe image generation, explicit image generation, auth session rejections, and URL-import failures emit a uniform `Handled failure` line (failure_kind + failure_signature) to the PostHog log pipeline, with the daily-triage queries documented in docs/prod-verification.md.
