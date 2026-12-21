---
"@eciperay/web": patch
---

Convert the meal detail host's read to `useSuspenseQuery` (#1229 tranche 6 — the deferred Option B Suspense conversion from #984): the meal read moves into a content component the host renders only when the route carries a meal id — the old `enabled: mealId.length > 0` gate restructured as a conditionally rendered child, so the hook itself is ungated. The section is wrapped in `Suspense` (the fallback renders the page in its loading state, as the old `isPending` gate did) and the shared `QueryErrorBoundary`; the fallback reads the failed query's cached error so a 404 still renders the not-found view while any other failure renders the generic error view with a retry, and a settled response with no meal still reads as not found.
