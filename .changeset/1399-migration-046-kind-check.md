---
"@eciperay/server": patch
---

Migration 046 now applies cleanly on databases where migration 047 already ran (#1399): its kind check on the reference-weight store lists the full kind set including 'garnish', matching migration 047, so the two migrations compose in either apply order instead of failing on existing 'garnish' rows.
