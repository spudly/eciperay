---
"@eciperay/server": patch
---

Enable SSR in preview environments: set `SSR_PUBLIC_RECIPE` and `SSR_RENDERER_BUNDLE_PATH` in `fly.preview.toml` and `fly.review.toml` so the persistent preview and PR review apps serve the server-rendered public recipe routes (matching production's `fly.toml`) and release sweeps can exercise them before production.
