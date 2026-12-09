---
"@eciperay/web": patch
---

The Admin Data Quality page no longer refetches the whole queue after every per-row action (#960): each successful per-row mutation (generate image, run linking, set provenance, reword, make public) now patches the cached queue in place with `setQueryData` — the settled issue is removed, provenance/visibility and the derived action eligibility are updated, a reword moves the row to its new version, and a row whose issues are all settled leaves the queue. Failed mutations patch nothing, and the bulk Backfill all action keeps its single invalidate.
