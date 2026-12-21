---
"@eciperay/web": patch
---

Convert the recipe form host's tags read to `useSuspenseQuery` (#1229 tranche 14 — the deferred Option B Suspense conversion from #984): the tag-options lookup moves into a `TagsContent` child component that renders through a render prop under its own `Suspense` + `QueryErrorBoundary` pair, whose fallbacks render the same form — the Suspense fallback with the tags section's loading flag set (the old `isLoading` state) and the error fallback with empty tag options (the old failed query left data empty and rendered no error UI) — so no other section and none of the form's interactive state (field state, image staging, drag-and-drop, linking) unmount while the lookup is in flight or after it fails. The old query was ungated, so the hook stays ungated; mutations and the form's interactive state do not convert — reads only. No other host converts in this tranche.
