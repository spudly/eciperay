---
"@eciperay/server": patch
---

Serve resized recipe-image variants as WebP instead of preserving the source format (#1334): the resize pipeline kept AI-generated PNG photos as PNG, so the recipe page's w=1200 hero variant weighed 2,360 KiB (~72% of page bytes and the LCP element). Variants are now re-encoded to WebP at quality 80 — the same hero pixels measure ~110 KiB — and the cached-variant key carries the `.webp` format suffix so pre-fix variants cached in storage under the old key are never served again (they remain matched by variant deletion's `__w` prefix listing).
