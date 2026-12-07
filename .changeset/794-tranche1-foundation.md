---
"@eciperay/server": patch
"@eciperay/types": patch
"@eciperay/client": patch
---

Repair and complete the recipe-finding foundation (#794, tranche 1, no UI): the discovery feed SQL no longer filters on the dropped `recipes.status` column; the saved-recipes list returns full card data (slug, image, author, rating/satiety meta) and only surfaces a saved recipe while it is public, owned by the saver, or shared with the saver; `GET /public/recipes` resolves optional auth and excludes an authenticated viewer's hard-hidden recipes (anonymous behavior unchanged); and the client discovery API is complete — feed, save/unsave/listSaved, hide/unhide/listHidden, recordSignal, and listFollowing/follow/unfollow — with `discoveryFeed`, `savedRecipes`, and `hiddenRecipes` query keys.
