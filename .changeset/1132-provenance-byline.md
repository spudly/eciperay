---
'@eciperay/client': patch
---

Fix imported recipes being credited to their importer (#1132): list/feed payloads (public list, discovery feed, saved recipes) now carry the recipe's provenance, and every byline surface — web masonry and lists, app lists, the swipe deck, the landing recipe rail, the SSR browse props, and recipe JSON-LD — resolves the credited author through the new `resolveRecipeBylineAuthor`: `original` provenance credits the owner, any other provenance credits the recorded provenance author, and an imported recipe with no recorded author gets no byline at all.
