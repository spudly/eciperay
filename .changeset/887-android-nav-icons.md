---
'@eciperay/app': patch
---

Android: the bottom tab bar no longer renders placeholder boxes above
the Home / Recipes / Meals / Add / Profile labels (#887). The tabs are
label-only by design (#668), but with no icon renderer supplied,
react-navigation fell back to its MissingIcon placeholder glyph, which
Android's font cannot draw. The tab navigator now supplies an explicit
empty icon renderer so the tabs stay label-only.
