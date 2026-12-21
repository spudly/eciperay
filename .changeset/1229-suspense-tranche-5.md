---
"@eciperay/web": patch
---

Convert the unified landing host's reads to `useSuspenseQuery` (#1229 tranche 5 — the deferred Option B Suspense conversion from #984): the shared public recipe rail and, for signed-in viewers, the recently-viewed recipes and today's meal plan reads move into per-variant content components — the old `enabled: isSignedIn` gates restructured as conditionally rendered children, so the hooks themselves are ungated. The section is wrapped in `Suspense` (the fallback renders the page in its loading state, as the old loading gates did) and the shared `QueryErrorBoundary` (a failed fetch now shows the route error view with a retry instead of silently rendering empty sections). The cook-log form state and mutation are untouched.
