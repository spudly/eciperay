---
'@eciperay/web': patch
'@eciperay/app': patch
'@eciperay/client': patch
---

Recipe provenance attribution on the recipe detail page (#609
attribution tranche): adopt @spudly/ui 15.1.0 (DS #945) via a
minimal lockfile delta — only the @spudly/ui version/resolved/
integrity lines change, so the existing Tamagui layout is preserved —
and pass the new `attribution` data prop on both RecipeDetailPage
overview surfaces (owner and guest, web and app hosts). The shared
client mapping (`recipeAttribution`) composes the line from the
recipe's provenance record: a URL import renders "Recipe from
<source host>" as a link to the original URL, a cookbook-photo or
other identified-source import renders "From <identification>" as
plain text, and every other provenance (original, AI-generated,
text/bulk, shared clone, or no record) passes no attribution, so
those recipes render exactly as before.
