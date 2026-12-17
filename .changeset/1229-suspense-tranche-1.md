---
"@eciperay/web": patch
---

Convert the tags and admin data-quality hosts' reads to `useSuspenseQuery` (#1229 tranche 1 — the deferred Option B Suspense conversion from #984): each host's single ungated read moves into a per-section content component wrapped in `Suspense` (the DS page's own loading state as fallback) and a new shared `QueryErrorBoundary` (a failed fetch now shows the route error view with a retry instead of a silent empty list). Both routes' SSR loaders already prefetch the same query keys, so the settled first paint is unchanged. Mutations, forms, and all other hosts are untouched.
