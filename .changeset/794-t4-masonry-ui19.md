---
"@eciperay/client": patch
"@eciperay/app": patch
"@eciperay/web": patch
---

Adopt @spudly/ui 19's photo-forward DiscoveryCard on the discovery surfaces (#794 tranche 4, DS #1205): bump @spudly/ui from ^18.0.0 to ^19.0.0, stop composing author/rating/nutrition subtitles into discovery tiles (photo on top, title below, nothing else as text), and rewire the per-card actions to the new toggle contract — every action now carries a DS icon name (save = bookmark, not interested = thumbsDown, show less = trash, follow = profile) and a pressed state derived from the viewer's saved, hidden, show-less, and following lists, which the DS renders as ghost icon buttons overlaid in the photo's bottom-right corner.
