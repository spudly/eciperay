---
"@eciperay/web": patch
---

Convert the edit recipe and import review hosts' reads to `useSuspenseQuery` (#1229 tranche 4 — the deferred Option B Suspense conversion from #984): each host's single recipe read moves into a per-section content component the host renders only when the route carries a recipe id — the old `enabled: recipeId` gates restructured as conditionally rendered children, so the hooks themselves are ungated. Each section is wrapped in `Suspense` (rendering nothing while the read is in flight, as the old loading gates did) and the shared `QueryErrorBoundary` (a failed fetch now shows the route error view with a retry instead of rendering nothing forever). The edit form's submit handler, the import review's provenance selection state, and its confirm mutations are untouched.
