---
"@eciperay/web": patch
"@eciperay/server": patch
"@eciperay/types": patch
---

Fix the owner of a recipe getting the guest form on the public permalink route (#825): the public recipe response now carries a viewer-relative `viewerIsOwner` flag (set only when the authenticated viewer owns the recipe — the payload still never names the owner), and the web recipe page upgrades a flagged owner to the owner form from the public data itself, instead of falling back to the guest form whenever the authenticated detail fetch settles without the recipe. Non-owners and signed-out visitors keep the guest form unchanged.
