---
"@eciperay/web": patch
---

Convert the meal edit host's meal read to `useSuspenseQuery` (#1229 tranche 11 — the deferred Option B Suspense conversion from #984): the meal read moves into an edit-variant content component — the edit variant renders only on the edit route, so the old `enabled: isEdit` gate is restructured as a conditionally rendered child and the hook is ungated — while create mode has no page read and renders the form directly. The edit section is wrapped in `Suspense` (the fallback renders the form in its loading state, as the old `mealLoading` gate did) and the shared `QueryErrorBoundary`; the fallback reads the failed meal query's cached error so a 404 still renders the not-found view while any other failure renders the generic error view with a retry. The recipe search keeps its gate on the debounced text — it is an interactive picker fetch, not a page read — and the form state, hydration effect, and save mutation are unchanged.
