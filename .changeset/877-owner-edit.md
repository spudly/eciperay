---
"@eciperay/web": patch
---

Fix the recipe detail page rendering the owner the guest form with no Edit button (#877): the public recipe response is viewer-relative (it only carries `viewerIsOwner` when the request presented the viewer's token), but the web host cached it under a viewer-independent query key. A public fetch fired before the session was restored went out without a token, and that anonymous response stayed cached and kept serving the guest view after sign-in resolved. The public recipe query is now keyed by viewer, so a signed-in viewer always re-fetches with the token attached and the owner form renders. The viewer variant matrix now asserts the Edit link for every owner case, and a new host regression test covers the anonymous-to-owner upgrade.
