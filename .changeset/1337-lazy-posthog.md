---
"@eciperay/web": patch
---

The web PostHog adapter now loads posthog-js lazily (#1337): the SDK is fetched with a dynamic import at analytics consent/initialization time instead of being statically imported in the web entry graph, so unconsented users never download it. Adapter calls made while the chunk is in flight queue behind the load and init in call order, so consented users lose no events; feature-flag and session reads report unavailable until the SDK arrives, matching the SDK's own pre-init answers.
