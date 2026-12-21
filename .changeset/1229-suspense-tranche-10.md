---
"@eciperay/web": patch
---

Convert the meal plan edit host's reads to `useSuspenseQuery` (#1229 tranche 10 — the deferred Option B Suspense conversion from #984): the plan and meals reads move into per-variant content components — the edit variant renders only on the edit route, so the old `enabled: isEdit` gate on the plan read is restructured as a conditionally rendered child and both hooks are ungated, while the create variant converts only the meals read (creating a plan has no plan read). The section is wrapped in `Suspense` (the fallback renders the form in its loading state, as the old `planLoading` gate did) and the shared `QueryErrorBoundary`; the fallback reads the failed plan query's cached error so a 404 still renders the not-found view while any other failure renders the generic error view with a retry. The recipe search keeps its gate on the debounced text — it is an interactive picker fetch, not a page read — and the form hook and save mutation are unchanged.
