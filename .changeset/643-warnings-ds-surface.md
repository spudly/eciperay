---
'@eciperay/web': patch
'@eciperay/app': patch
---

Recipe detail: owner warnings now render through the @spudly/ui RecipeDetailPage warnings data prop (DS #948) instead of a host-rendered banner; the duplicate host RecipeWarningsBanner components are deleted (#643).
