---
'@eciperay/client': patch
'@eciperay/app': patch
---

Guard the post-import review against malformed recipe payloads (#1098): `recipeDetailToInput` and `recipePreviewViewData` now tolerate null or omitted ingredient, instruction, and tag arrays (and a null instruction body) instead of throwing, and `ImportReviewScreen` computes its preview guarded — a mapping failure is captured to analytics with its stage and recipe id while the review still renders, and a successful render tracks the new `import_review_opened` stage event so a future post-import death is bracketed in the event stream.
