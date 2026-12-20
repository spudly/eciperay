---
"@eciperay/web": patch
---

Convert the meal plan detail host's read to `useSuspenseQuery` (#1229 tranche 7 — the deferred Option B Suspense conversion from #984): the plan read moves into a content component the host renders only when the route carries a plan id — the old `enabled: planId.length > 0` gate restructured as a conditionally rendered child, so the hook itself is ungated. The section is wrapped in `Suspense` (the fallback renders the page in its loading state, as the old `isLoading` gate did) and the shared `QueryErrorBoundary`; the fallback reads the failed query's cached error so a 404 still renders the not-found view while any other failure renders the generic error view with a retry, a refetch 404 still wins over a cached plan, and a settled response with no plan still reads as not found.
