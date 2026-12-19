---
"@eciperay/web": patch
---

Convert the meals hub and shopping list hosts' reads to `useSuspenseQuery` (#1229 tranche 2 — the deferred Option B Suspense conversion from #984): the meals hub's two ungated list reads move into a per-section content component, and the shopping list's single read moves into its existing content component — its old `enabled: planId` gate restructured as a conditionally rendered child, so the hook itself is ungated. Each section is wrapped in `Suspense` (the DS page's own loading state as fallback) and the shared `QueryErrorBoundary` (a failed fetch now shows the route error view with a retry instead of a silent empty list). Both routes' SSR loaders already prefetch the same query keys, so the settled first paint is unchanged. Mutations, tab state, and the shopping list's checked-off persistence are untouched.
