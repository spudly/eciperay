---
"@eciperay/app": patch
---

Fix the Android release build failing to find posthog-cli: resolve @posthog/cli relative to packages/app (where it is a direct devDependency) before falling back to the monorepo root.
