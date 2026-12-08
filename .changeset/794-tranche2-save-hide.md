---
"@eciperay/server": patch
"@eciperay/types": patch
"@eciperay/client": patch
"@eciperay/web": patch
"@eciperay/app": patch
---

Wire up discovery save / hard hide on web and native (#794, tranche 2): when no search or filter is active, signed-in discovery on both hosts runs on the authenticated ranked feed (`GET /discovery/feed`, which now also returns each item's `authorId`); with a search active it keeps the public #611/#612 search. Signed-in discovery cards gain four actions — Save/Unsave (state-aware), Not interested (hard hide), Show less like this, and Follow/Unfollow — through a shared client hook (`useDiscoveryCardActions`) that fires the tranche-1 discovery calls and invalidates the feed + saved queries. Saved recipes merge into the own list with a "Saved" badge (Stephen's decision 4b — no distinct Saved section). Signed-out browse is unchanged and offers no actions. The Profile "Hidden recipes" list is gated on spudly/design-system#1108 (a `hiddenRecipes` data prop for the DS ProfilePage, which the pages-only DS does not yet expose).
