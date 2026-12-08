---
'@eciperay/app': patch
---

Android: the bottom tab bar now renders the same icons as web for
Home / Recipes / Meals / Add / Profile (and Feedback when shown)
instead of placeholder boxes (#887). The host passes only each
tab's semantic kind — the same kind the web shell passes for its
nav items — and @spudly/ui's NavIconView (design-system #1093)
chooses and renders the glyph. Previously the tab navigator
supplied no icon renderer, so react-navigation fell back to its
MissingIcon placeholder glyph, which Android's font cannot draw.
Requires the @spudly/ui release carrying NavIconView.
