---
"@eciperay/app": patch
---

Android: add a search entry point to the Recipes header (#888). The native stack header now carries a Search toggle that expands to the design system's SearchField in the header's title slot, wired to the screen's existing recipe search state — the same single search the web header drives — including the #611 syntax-help content. The field collapses back to the toggle when it loses focus with an empty term (the design-system #1066 mobile pattern); the labeled toggle stands in for the icon-only affordance until the design system ships a search glyph and the collapsing header search (#1066).
